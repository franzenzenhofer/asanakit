/** Between two legs the trunk ends in an arch. Its own lower edge is straight, and with the thighs it would be three sides of a box. */
import { dist, dot, lerp, sub, type Vec2 } from '../../core/vec2.js';
import { cutAt, distanceTo, lengthOf, type PartLines, type Strand, turnedRound } from './strand.js';
import type { Scene } from './visibility.js';

/** In statures: how far down the thigh the arch reaches at the most. */
const ARCH = 0.045;

/** In statures: a shorter line of a thigh has nothing to give to an arch. */
const REMNANT = 0.024;

/** The share of the edge between the thighs that each side of the arch takes. */
const SIDE = 0.48;

/** In statures: two lines whose ends are this near to each other meet. */
const MEETING = 0.012;

const LOWER_LEG = /^(?:shin|foot)[LR]$/;

/** The cosine of the least turn between an edge and a thigh that is a corner. */
const CORNER = 0.6;

const STEPS = 6;

/** A smooth way from one place to another, that leaves and arrives in the direction of the corner. */
const bend = (from: Vec2, corner: Vec2, to: Vec2): Vec2[] =>
  Array.from({ length: STEPS - 1 }, (_, i) => {
    const share = (i + 1) / STEPS;
    return lerp(lerp(from, corner, share), lerp(corner, to, share), share);
  });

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

/** Whether a shin or a foot lies over this place, and with it over the thigh that the edge would have met there. */
const isUnderLeg = (place: Vec2, limbs: readonly Limb[], unit: number): boolean =>
  limbs.some(({ part, strands }) => LOWER_LEG.test(part) && strands.some((line) => distanceTo(place, line) < MEETING * unit));

/** Whether the edge and the line of a thigh meet in a corner, and do not go on into each other. */
const isCorner = (edge: Strand, { limb, strand, isStart }: ThighEnd): boolean => {
  const line = limb.strands[strand] as Strand;
  const { points } = isStart ? line : turnedRound(line);
  const [along, down] = [edge.points, points].map(([from, to]) => sub(to as Vec2, from as Vec2)) as [Vec2, Vec2];
  return dot(along, down) < CORNER * Math.sqrt(dot(along, along) * dot(down, down));
};

const archOf = (edge: Strand, limbs: readonly Limb[], unit: number): Strand => {
  const back = turnedRound(edge);
  const first = thighAt(edge.points[0] as Vec2, limbs, unit);
  const last = thighAt(back.points[0] as Vec2, limbs, unit);
  const longest = Math.min(ARCH * unit, SIDE * lengthOf(edge));
  if (first !== null && last !== null) {
    return first.limb === last.limb ? edge : turnedRound(bentInto(turnedRound(bentInto(edge, first, longest)), last, longest));
  }
  if (first !== null && isCorner(edge, first) && isUnderLeg(back.points[0] as Vec2, limbs, unit)) return bentInto(edge, first, longest);
  if (last !== null && isCorner(back, last) && isUnderLeg(edge.points[0] as Vec2, limbs, unit)) return turnedRound(bentInto(back, last, longest));
  return edge;
};

export const roundedCrotch = (lines: readonly PartLines[], { unit }: Scene): PartLines[] => {
  const limbs = lines.map(({ part, strands }): Limb => ({ part, strands: [...strands] }));
  const trunk = limbs.find(({ part }) => part === 'torso');
  trunk?.strands.forEach((edge, i) => {
    trunk.strands[i] = archOf(edge, limbs, unit);
  });
  return limbs;
};
