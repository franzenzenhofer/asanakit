/** Between two legs the trunk ends in an arch. Its own lower edge is straight, and with the thighs it would be three sides of a box. */
import { dist, dot, sub, type Vec2 } from '../../core/vec2.js';
import { ARCH, bend, SIDE } from './arch.js';
import { cutAt, distanceTo, lengthOf, type PartLines, type Strand, turnedRound } from './strand.js';
import type { Scene } from './visibility.js';

/** In statures: a shorter line of a thigh has nothing to give to an arch. */
const REMNANT = 0.024;

/** In statures: two lines whose ends are this near to each other meet. */
const MEETING = 0.012;

const LOWER_LEG = /^(?:shin|foot)[LR]$/;

/** The sine of the least turn that is a corner. */
const LEAST_TURN = 0.05;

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

/**
 * Whether the edge and the line of a thigh meet in a corner that the body has round it, as a crotch has. Where the back of the
 * thigh goes on into the seat the corner is on the outside, or there is none. `turning` is 1 where the line runs with the clock.
 */
const isHollow = (edge: Strand, { limb, strand, isStart }: ThighEnd, turning: 1 | -1, unit: number): boolean => {
  const line = limb.strands[strand] as Strand;
  // As far as an arch reaches: the first step alone runs along the ball of the hip, and there a round seat looks like a corner.
  const [along, down] = [edge, isStart ? line : turnedRound(line)].map((way) => {
    const [first] = cutAt(way, Math.min(ARCH * unit, lengthOf(way) / 2));
    return sub(first.at(-1) as Vec2, first[0] as Vec2);
  }) as [Vec2, Vec2];
  const turn = (down[1] * along[0] - down[0] * along[1]) * turning;
  return turn < -LEAST_TURN * Math.sqrt(dot(along, along) * dot(down, down));
};

const archOf = (edge: Strand, limbs: readonly Limb[], unit: number): Strand => {
  const back = turnedRound(edge);
  const hollowAt = (line: Strand, turning: 1 | -1): ThighEnd | null => {
    const end = thighAt(line.points[0] as Vec2, limbs, unit);
    return end !== null && isHollow(line, end, turning, unit) ? end : null;
  };
  // A leg that is lifted aside goes straight on from the edge: it is no corner, and the other leg has one all the same.
  const goesOnAt = (place: Vec2): boolean => thighAt(place, limbs, unit) !== null || isUnderLeg(place, limbs, unit);
  const [first, last] = [hollowAt(edge, 1), hollowAt(back, -1)];
  const longest = Math.min(ARCH * unit, SIDE * lengthOf(edge));
  if (first !== null && last !== null) {
    return first.limb === last.limb ? edge : turnedRound(bentInto(turnedRound(bentInto(edge, first, longest)), last, longest));
  }
  if (first !== null && goesOnAt(back.points[0] as Vec2)) return bentInto(edge, first, longest);
  if (last !== null && goesOnAt(edge.points[0] as Vec2)) return turnedRound(bentInto(back, last, longest));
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
