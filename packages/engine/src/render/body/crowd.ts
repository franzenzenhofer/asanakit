/**
 * Where lines of one limb run close beside each other, as those of a foot, a shin and a thigh that point at the camera do, they
 * would fill into a blob. There is room for the edge of the body and for the line of what lies nearest, and the others give way.
 */
import { dist, dot, sub, type Vec2 } from '../../core/vec2.js';
import { type Bit, bitsOf, isInner, middleOf, nearby, nearestOn } from './bits.js';
import type { BodyPart, PartId } from './part.js';
import { isClosed, type PartLines, type Strand } from './strand.js';
import type { Scene } from './visibility.js';

/** In line widths. Two lines whose middles are nearer than this touch, and between two that are each this near is no room for a third. */
const TOUCHING = 1;
const NO_ROOM = 2;

/** The cosine of the angle up to which two lines run beside each other. */
const BESIDE = 0.8;

/**
 * In line widths: between two lines whose middles are nearer than this the white is so narrow that they look like one thick line, or like a wedge
 * where they part. There the farther one gives way, also at the edge of the body, and ends at the nearer one. `LEVEL` is how far ahead or behind
 * the other one may begin and still be beside it.
 */
const ONE_BLOT = 1.7;
const LEVEL = 0.5;

/** In line widths: how finely a line is looked at, and the least that gives way at the end of a line and within it, and that stays. */
const STEP = 0.5;
const LEAST_END = 2.5;
const LEAST_GAP = 3.2;
const LEAST_LEFT = 3;

/** In line widths: where the outlines of two pieces of a part take turns, its line makes steps to the side that nobody sees. They go with the line. */
const STEP_ASIDE = 0.15;

/** In steps: how far what stays runs on into a gap. */
const INTO_GAP = 2;

/** In line widths: on how much of its old way a line that gave way reaches the one beside it, and the cosine of the sharpest turn it takes for that. */
const OVER = 2.2;
const ONWARD = 0.5;

const HAND_OR_FOOT = /^(?:hand|foot)/;

/** Everything that is asked while lines are thinned out. */
interface Crowd {
  readonly line: number;
  readonly near: (bit: Bit) => readonly Bit[];
  /** The pieces near one that are of the same limb or of the trunk, but not of the same part. */
  readonly besides: (bit: Bit) => readonly Bit[];
  /**
   * The pieces near one that are drawn in its tone, but not of the same part. A grey line beside a black one is no blot, but the trunk
   * and the limbs that grow out of it give way to each other on both sides, or the left half of a figure would look other than the right one. A hand and a foot stay whole beside their own limb, for they are too small to lose a line.
   */
  readonly sameTone: (bit: Bit) => readonly Bit[];
  /** Whether a piece is not at the edge of the body. */
  readonly isInner: (bit: Bit) => boolean;
  /** The pieces that stay and are no scraps: of the parts where nothing gives way, and of the nearer ones of the others. */
  readonly kept: Set<Bit>;
  /** The pieces that gave way. */
  readonly gone: Set<Bit>;
  /** The pieces for which others gave way. They stay, or nothing would be left of both. */
  readonly relied: Set<Bit>;
  /** Whether the part of the first piece lies in front of that of the second. */
  readonly isOver: (a: Bit, b: Bit) => boolean;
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

/** The nearest place on a line that counts and runs so close beside this piece that the two are one blot. */
const blotAt = (bit: Bit, { sameTone, line }: Crowd, counts: (other: Bit) => boolean): Vec2 | null => {
  const at = middleOf(bit);
  let [nearest, within]: [Vec2 | null, number] = [null, ONE_BLOT * line];
  for (const other of sameTone(bit)) {
    if (Math.abs(dot(other.way, bit.way)) < BESIDE) continue;
    const place = nearestOn(other, at);
    const distance = dist(place, at);
    if (distance >= within || Math.abs(dot(sub(place, at), bit.way)) > LEVEL * line || !counts(other)) continue;
    [nearest, within] = [place, distance];
  }
  return nearest;
};

/** Whether a piece may give way at all. Most have nothing near them, and only for the others it is asked where the body ends, which takes long. */
const mayGiveWay = (bit: Bit, crowd: Crowd): boolean =>
  blotAt(bit, crowd, () => true) !== null || (isCrowded(bit, crowd, () => true) && crowd.isInner(bit));

/** Whether another piece is sure to stay and does not lie behind this one. A line never gives way to one that may still give way itself: both would be gone. */
const isBefore = (bit: Bit, { kept, isOver }: Crowd) => (other: Bit): boolean => kept.has(other) && !isOver(bit, other);

/** Whether an inner piece has no room between lines that stay or that are the edge of the body. */
const isFilled = (bit: Bit, crowd: Crowd): boolean =>
  isCrowded(bit, crowd, () => true) && crowd.isInner(bit) && isCrowded(bit, crowd, (other) => crowd.kept.has(other) || !crowd.isInner(other));

/** Notes what happened to the pieces of a line, and on which edges of the body the eye relies for those that are gone. No line gives way to a scrap. */
const noted = (runs: readonly Run[], crowd: Crowd): void => {
  for (const run of runs) for (const bit of run.bits) {
    if (!run.stays) crowd.gone.add(bit);
    else if (lengthOfRun(run) >= LEAST_LEFT * crowd.line) crowd.kept.add(bit);
    if (run.stays || blotAt(bit, crowd, isBefore(bit, crowd)) !== null) continue;
    for (const other of crowd.besides(bit)) if (dist(middleOf(other), middleOf(bit)) < NO_ROOM * crowd.line && !crowd.isInner(other)) crowd.relied.add(other);
  }
};

interface Run {
  readonly bits: readonly Bit[];
  readonly stays: boolean;
}

const lengthOfRun = ({ bits }: Pick<Run, 'bits'>): number => bits.reduce((sum, { from, to }) => sum + dist(from, to), 0);

/** How pieces of a line are judged. One that is too short for a blot often closes the edge of the body between two others, and only inside it has it to have room. */
const judgeOf = (bits: readonly Bit[], crowd: Crowd): ((bit: Bit) => boolean) => {
  const isScrap = lengthOfRun({ bits }) < LEAST_END * crowd.line;
  return (bit) => !crowd.relied.has(bit) && ((!isScrap && blotAt(bit, crowd, isBefore(bit, crowd)) !== null) || isFilled(bit, crowd));
};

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
const turnedOver = (runs: readonly Run[], isWrong: (run: Run, i: number) => boolean): Run[] => {
  const turned = runs.map((run, i) => (runs.length > 1 && isWrong(run, i) ? { ...run, stays: !run.stays } : run));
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

const isStep = ({ from, to }: Bit, { line }: Crowd): boolean => dist(from, to) < STEP_ASIDE * line;

/** Which pieces of a line stay. */
const verdictsOn = (bits: readonly Bit[], crowd: Crowd): boolean[] => {
  const givesWay = judgeOf(bits, crowd);
  let stays = true;
  return bits.map((bit) => {
    if (!isStep(bit, crowd)) stays = !givesWay(bit);
    return stays;
  });
};

/** Whether a piece, whatever its way, is so near to a line in front of it that it is only a knob on that. Past the end of that line it is none. */
const isKnob = (bit: Bit, crowd: Crowd): boolean => crowd.sameTone(bit).some((other) => {
  const off = sub(nearestOn(other, middleOf(bit)), middleOf(bit));
  return Math.sqrt(dot(off, off)) < ONE_BLOT * crowd.line && Math.abs(dot(off, other.way)) < LEVEL * crowd.line && isBefore(bit, crowd)(other);
});

const thinned = (strand: Strand, bits: readonly Bit[], crowd: Crowd): readonly Strand[] => {
  const { line, isInner: isWithin } = crowd;
  const stays = verdictsOn(bits, crowd);
  const start = turnedToGap(bits, stays);
  const turned = <Item>(items: readonly Item[]): Item[] => [...items.slice(start), ...items.slice(0, start)];
  const isShortGap = (least: number) => (run: Run): boolean => !run.stays && lengthOfRun(run) < least * line;
  const isLeftover = (run: Run): boolean =>
    run.stays && (lengthOfRun(run) < line || (lengthOfRun(run) < LEAST_LEFT * line && run.bits.every((bit) => isWithin(bit) || isKnob(bit, crowd))));
  const wide = turnedOver(turnedOver(runsOf(turned(bits), turned(stays)), isShortGap(LEAST_END)), isLeftover);
  const runs = withEnds(turnedOver(wide, (run, i) => i > 0 && i < wide.length - 1 && isShortGap(LEAST_GAP)(run)));
  const strands = runs.every((run) => run.stays) ? [strand] : runs.flatMap((run) => (run.stays ? [strandOf(run.bits)] : []));
  noted(runs, crowd);
  return strands;
};

/** Where the last piece of a line goes over into the one beside which the rest of it gave way, be that of the same part or of the next one. */
const goesOverAt = (last: Bit, crowd: Crowd): Vec2 | null => {
  let [place, farthest]: [Vec2 | null, number] = [null, 0];
  for (const bit of crowd.near(last)) {
    const off = sub(middleOf(bit), last.to);
    const distance = Math.sqrt(dot(off, off));
    if (!crowd.gone.has(bit) || distance <= farthest || distance > OVER * crowd.line || dot(off, last.way) < ONWARD * distance) continue;
    const beside = blotAt(bit, crowd, isBefore(bit, crowd));
    if (beside !== null) [place, farthest] = [beside, distance];
  }
  return place;
};

const turnedBit = ({ from, to, way, ...rest }: Bit): Bit => ({ ...rest, from: to, to: from, way: [-way[0], -way[1]] });

/** A line that is closed where the white between it and a nearer one became too narrow. */
const closedOver = (part: PartId, strand: Strand, crowd: Crowd): Strand => {
  const bits = bitsOf(part, strand, STEP * crowd.line).filter((bit) => !isStep(bit, crowd));
  const [first, last] = [bits[0], bits.at(-1)];
  if (first === undefined || last === undefined || isClosed(strand)) return strand;
  const [before, after] = [goesOverAt(turnedBit(first), crowd), goesOverAt(last, crowd)];
  return {
    points: [...(before ? [before] : []), ...strand.points, ...(after ? [after] : [])],
    creases: [...(before ? [first.isCrease] : []), ...strand.creases, ...(after ? [last.isCrease] : [])],
  };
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
  const parts = new Map(scene.parts.map((part) => [part.id, part]));
  const isGrey = (id: PartId): boolean => parts.get(id)?.side === 'left';
  const isOfOneTip = (a: PartId, b: PartId): boolean => (HAND_OR_FOOT.test(a) || HAND_OR_FOOT.test(b)) && rootOf(a) === rootOf(b);
  const near = nearby(bits, (NO_ROOM + STEP) * scene.line);
  const known = new Map<Bit, boolean>();
  return {
    line: scene.line,
    near,
    besides: (bit): Bit[] => near(bit).filter(({ part }) =>
      part !== bit.part && (part === 'torso' || bit.part === 'torso' || rootOf(part) === rootOf(bit.part))),
    sameTone: (bit): Bit[] => near(bit).filter(({ part }) =>
      part !== bit.part && (bit.part === 'torso' || (part === 'torso' && rootOf(bit.part) === bit.part) || isGrey(part) === isGrey(bit.part)) && !isOfOneTip(part, bit.part)),
    isInner: (bit): boolean => {
      const inner = known.get(bit) ?? isInner(bit, scene);
      known.set(bit, inner);
      return inner;
    },
    kept: new Set(),
    gone: new Set(),
    relied: new Set(),
    isOver: (a, b): boolean => {
      const [first, second] = [parts.get(a.part), parts.get(b.part)];
      return first !== undefined && second !== undefined && scene.precedence(first, second) > 0;
    },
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
  return lines.map(({ part, strands }) => ({ part, strands: (left.get(part) ?? strands).map((strand) => closedOver(part, strand, crowd)) }));
};
