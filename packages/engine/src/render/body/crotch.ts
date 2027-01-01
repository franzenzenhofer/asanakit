/** Between two legs the trunk ends in an arch. Its own lower edge is straight, and with the thighs it would be three sides of a box. */
import { dist, type Vec2 } from '../../core/vec2.js';
import { ARCH, bend, SIDE } from './arch.js';
import { cutAt, lengthOf, type PartLines, type Strand, turnedRound } from './strand.js';
import type { Scene } from './visibility.js';

/** In statures: a shorter line of a thigh has nothing to give to an arch. */
const REMNANT = 0.024;

/** In statures: two lines whose ends are this near to each other meet. */
const MEETING = 0.012;

/** Lines that can be changed. */
interface Limb {
  readonly part: PartLines['part'];
  readonly strands: Strand[];
}

/** The end of a line of a thigh. */
interface ThighEnd {
  readonly limb: Limb;
  readonly strand: number;
  readonly isStart: boolean;
}

/** The thigh whose line has an end at this place. */
const thighAt = (place: Vec2, limbs: readonly Limb[], unit: number): ThighEnd | null => {
  const within = MEETING * unit;
  for (const limb of limbs) {
    if (limb.part !== 'thighL' && limb.part !== 'thighR') continue;
    for (const [strand, line] of limb.strands.entries()) {
      if (lengthOf(line) < REMNANT * unit) continue;
      const { points } = line;
      if (dist(points[0] as Vec2, place) < within) return { limb, strand, isStart: true };
      if (dist(points.at(-1) as Vec2, place) < within) return { limb, strand, isStart: false };
    }
  }
  return null;
};

const plain = (points: readonly Vec2[]): Strand => ({ points, creases: points.slice(1).map(() => false) });

/** The edge with its beginning bent into the line of a thigh, which gives up that much of itself. */
const bentInto = (edge: Strand, { limb, strand, isStart }: ThighEnd, longest: number): Strand => {
  const line = limb.strands[strand] as Strand;
  const thigh = isStart ? line : turnedRound(line);
  const by = Math.min(longest, lengthOf(thigh) / 2);
  const [rest, leg] = [cutAt(edge, by)[1], plain(cutAt(thigh, by)[1])];
  limb.strands[strand] = isStart ? leg : turnedRound(leg);
  const [from, to] = [leg.points[0] as Vec2, rest[0] as Vec2];
  return plain([from, ...bend(from, edge.points[0] as Vec2, to), ...rest]);
};

const archOf = (edge: Strand, limbs: readonly Limb[], unit: number): Strand => {
  const first = thighAt(edge.points[0] as Vec2, limbs, unit);
  const last = thighAt(edge.points.at(-1) as Vec2, limbs, unit);
  if (first === null || last === null || first.limb === last.limb) return edge;
  const longest = Math.min(ARCH * unit, SIDE * lengthOf(edge));
  const oneSide = bentInto(edge, first, longest);
  return turnedRound(bentInto(turnedRound(oneSide), last, longest));
};

export const roundedCrotch = (lines: readonly PartLines[], { unit }: Scene): PartLines[] => {
  const limbs = lines.map(({ part, strands }): Limb => ({ part, strands: [...strands] }));
  const trunk = limbs.find(({ part }) => part === 'torso');
  trunk?.strands.forEach((edge, i) => {
    trunk.strands[i] = archOf(edge, limbs, unit);
  });
  return limbs;
};
