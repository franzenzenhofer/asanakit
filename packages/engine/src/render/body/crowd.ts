/**
 * Where lines of one limb run close beside each other, as those of a foot, a shin and a thigh that point at the camera do, they
 * would fill into a blob. There is room for the edge of the body and for the line of what lies nearest, and the others give way.
 */
import { dist, dot, sub } from '../../core/vec2.js';
import { type Bit, bitsOf, isInner, middleOf, nearby, nearestOn } from './bits.js';
import type { BodyPart, PartId } from './part.js';
import type { PartLines, Strand } from './strand.js';
import type { Scene } from './visibility.js';

/** In line widths. Two lines whose middles are nearer than this touch, and between two that are each this near is no room for a third. */
const TOUCHING = 1;
const NO_ROOM = 2;

/** The cosine of the angle up to which two lines run beside each other. */
const BESIDE = 0.8;

/** In line widths: how finely a line is looked at, and the least that gives way or stays. */
const STEP = 0.5;
const LEAST_GAP = 2.5;
const LEAST_LEFT = 3;

/** In steps. */
const INTO_GAP = 2;

/** Everything that is asked while lines are thinned out. */
interface Crowd {
  readonly line: number;
  /** The pieces near one that are of the same limb or of the trunk, but not of the same part. */
  readonly besides: (bit: Bit) => readonly Bit[];
  /** Whether a piece is not at the edge of the body. */
  readonly isInner: (bit: Bit) => boolean;
  /** The pieces that stay: of the parts where nothing gives way, and of the nearer ones of the others. */
  readonly kept: Set<Bit>;
}

/** Whether the lines that count leave no room for this piece. */
const isCrowded = (bit: Bit, { besides, line }: Crowd, counts: (other: Bit) => boolean): boolean => {
  const at = middleOf(bit);
  const reach = NO_ROOM * line;
  let [left, right] = [Infinity, Infinity];
  for (const other of besides(bit)) {
    if (Math.abs(dot(other.way, bit.way)) < BESIDE) continue;
    const off = sub(nearestOn(other, at), at);
    const distance = Math.sqrt(dot(off, off));
    if (distance >= reach || !counts(other)) continue;
    if (off[0] * bit.way[1] - off[1] * bit.way[0] > 0) left = Math.min(left, distance);
    else right = Math.min(right, distance);
  }
  return Math.min(left, right) < TOUCHING * line || Math.max(left, right) < reach;
};

/** Whether a piece may give way at all. Most have nothing near them, and only for the others it is asked where the body ends, which takes long. */
const mayGiveWay = (bit: Bit, crowd: Crowd): boolean => isCrowded(bit, crowd, () => true) && crowd.isInner(bit);

const givesWay = (bit: Bit, crowd: Crowd): boolean =>
  mayGiveWay(bit, crowd) && isCrowded(bit, crowd, (other) => crowd.kept.has(other) || !crowd.isInner(other));

interface Run {
  readonly bits: readonly Bit[];
  readonly stays: boolean;
}

const lengthOfRun = ({ bits }: Run): number => bits.reduce((sum, { from, to }) => sum + dist(from, to), 0);

const runsOf = (bits: readonly Bit[], stays: readonly boolean[]): Run[] => {
  const runs: { bits: Bit[]; stays: boolean }[] = [];
  bits.forEach((bit, i) => {
    const last = runs.at(-1);
    if (last !== undefined && last.stays === stays[i]) last.bits.push(bit);
    else runs.push({ bits: [bit], stays: stays[i] === true });
  });
  return runs;
};

/** The runs for which something holds go over to the other kind. */
const turnedOver = (runs: readonly Run[], isWrong: (run: Run) => boolean): Run[] => {
  const turned = runs.map((run) => (runs.length > 1 && isWrong(run) ? { ...run, stays: !run.stays } : run));
  return runsOf(turned.flatMap(({ bits }) => bits), turned.flatMap((run) => run.bits.map(() => run.stays)));
};

/** What stays runs on a little into each gap, so that it ends under the line that the gap is beside. */
const withEnds = (runs: readonly Run[]): Run[] => {
  const stays = runs.flatMap((run, i) => run.bits.map((_, k) =>
    run.stays || (i > 0 && k < INTO_GAP) || (i < runs.length - 1 && k >= run.bits.length - INTO_GAP)));
  return runsOf(runs.flatMap(({ bits }) => bits), stays);
};

const strandOf = (bits: readonly Bit[]): Strand =>
  ({ points: [(bits[0] as Bit).from, ...bits.map(({ to }) => to)], creases: bits.map(({ isCrease }) => isCrease) });

/** What stays of a ring begins after a gap, not where the ring happens to. */
const turnedToGap = (bits: readonly Bit[], stays: readonly boolean[]): number => {
  const [first, last] = [bits[0], bits.at(-1)];
  const isRing = first !== undefined && last !== undefined && dist(first.from, last.to) === 0;
  return isRing && stays[0] === true ? Math.max(stays.indexOf(false), 0) : 0;
};

const thinned = (strand: Strand, bits: readonly Bit[], crowd: Crowd): readonly Strand[] => {
  const { line, kept, isInner: isWithin } = crowd;
  const stays = bits.map((bit) => !givesWay(bit, crowd));
  const start = turnedToGap(bits, stays);
  const turned = <Item>(items: readonly Item[]): Item[] => [...items.slice(start), ...items.slice(0, start)];
  const wide = turnedOver(runsOf(turned(bits), turned(stays)), (run) => !run.stays && lengthOfRun(run) < LEAST_GAP * line);
  const runs = withEnds(turnedOver(wide, (run) => run.stays && lengthOfRun(run) < LEAST_LEFT * line && run.bits.every(isWithin)));
  const left = runs.filter((run) => run.stays);
  for (const run of left) run.bits.forEach((bit) => kept.add(bit));
  return left.length === runs.length ? [strand] : left.map((run) => strandOf(run.bits));
};

/** The first segment of the limb of a part, and for the trunk the trunk. */
const rootsOf = (parts: readonly BodyPart[]): ((id: PartId) => PartId) => {
  const parents = new Map(parts.map(({ id, joint }) => [id, joint?.parent ?? 'torso']));
  const rootOf = (id: PartId): PartId => {
    const parent = parents.get(id) ?? 'torso';
    return parent === 'torso' ? id : rootOf(parent);
  };
  const roots = new Map(parts.map(({ id }) => [id, rootOf(id)]));
  return (id) => roots.get(id) ?? id;
};

/** These parts from the nearest to the farthest: by how many of the others each of them lies over. Only for a few, as depths take long to compare. */
const nearestFirst = (parts: readonly BodyPart[], precedence: Scene['precedence']): PartId[] => {
  const over = new Map(parts.map((part) => [part.id, parts.reduce((sum, other) => sum + (other === part ? 0 : Math.sign(precedence(part, other))), 0)]));
  return parts.map(({ id }) => id).sort((a, b) => (over.get(b) ?? 0) - (over.get(a) ?? 0));
};

const crowdOf = (bits: readonly Bit[], scene: Scene): Crowd => {
  const rootOf = rootsOf(scene.parts);
  const near = nearby(bits, (NO_ROOM + STEP) * scene.line);
  const known = new Map<Bit, boolean>();
  return {
    line: scene.line,
    besides: (bit): Bit[] => near(bit).filter(({ part }) =>
      part !== bit.part && (part === 'torso' || bit.part === 'torso' || rootOf(part) === rootOf(bit.part))),
    isInner: (bit): boolean => {
      const inner = known.get(bit) ?? isInner(bit, scene);
      known.set(bit, inner);
      return inner;
    },
    kept: new Set(),
  };
};

/** The lines of all parts without what has no room beside the others of its limb and of the trunk. */
export const withoutCrowds = (lines: readonly PartLines[], scene: Scene): PartLines[] => {
  const pieces = new Map(lines.map(({ part, strands }) => [part, strands.map((strand) => ({ strand, bits: bitsOf(part, strand, STEP * scene.line) }))]));
  const all = [...pieces.values()].flat().flatMap(({ bits }) => bits);
  const crowd = crowdOf(all, scene);
  const crowded = new Set(all.filter((bit) => mayGiveWay(bit, crowd)).map(({ part }) => part));
  for (const bit of all) if (!crowded.has(bit.part)) crowd.kept.add(bit);
  const left = new Map(nearestFirst(scene.parts.filter(({ id }) => crowded.has(id)), scene.precedence)
    .map((id) => [id, (pieces.get(id) ?? []).flatMap(({ strand, bits }) => thinned(strand, bits, crowd))]));
  return lines.map(({ part, strands }) => ({ part, strands: left.get(part) ?? strands }));
};
