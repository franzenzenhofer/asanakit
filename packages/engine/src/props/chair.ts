/**
 * A folding yoga chair, reduced to its legs, its seat and its open back. The defaults of the format are one of 47 cm
 * width, 48 cm depth and 78 cm height with the seat at 42 cm (https://www.yogitri.com/yoga-chair-silver), for a figure
 * 1.70 m tall. With `yaw` 0 somebody who sits on it looks to +z, so its back is at -z.
 */
import type { Vec3 } from '../core/vec3.js';
import { boxTop, type Box, type Polygon, type Polyline } from './primitives.js';
import type { PropModule, PropOf } from './shapes.js';
import { inRoom, turnOf } from './standing.js';

type Chair = PropOf<'chair'>;

/** Estimates: a steel tube of 2.5 cm, and a seat of 2 cm. */
const TUBE_RADIUS = 0.0075;
const SEAT_THICKNESS = 0.012;

/** The lower bar of the back, as a fraction of its height. Between it and the seat the back is open. */
const LOWER_BAR = 0.55;

type Tube = readonly [from: Vec3, to: Vec3];

/** From the middle of the chair to the middle of a tube at its corner, so that the tubes stay inside its measures. */
const reachOf = ({ width, depth }: Chair): readonly [number, number] => [width / 2 - TUBE_RADIUS, depth / 2 - TUBE_RADIUS];

/** The legs end and the back begins at `joint`, the height where they meet the seat. */
const tubesOf = (chair: Chair, joint: number): Tube[] => {
  const [side, front] = reachOf(chair);
  const top = chair.seatHeight + chair.backHeight - TUBE_RADIUS;
  const bar = chair.seatHeight + chair.backHeight * LOWER_BAR;
  const own: Tube[] = [
    ...[-side, side].flatMap((x): Tube[] => [
      [[x, 0, front], [x, joint, front]],
      [[x, 0, -front], [x, joint, -front]],
      [[x, joint, -front], [x, top, -front]],
    ]),
    ...[bar, top].map((y): Tube => [[-side, y, -front], [side, y, -front]]),
  ];
  return own.map(([from, to]): Tube => [inRoom(chair, from), inRoom(chair, to)]);
};

const seatOf = (chair: Chair): Box => {
  const [side, front] = reachOf(chair);
  const thickness = Math.min(SEAT_THICKNESS, chair.seatHeight);
  return {
    kind: 'box',
    centre: inRoom(chair, [0, chair.seatHeight - thickness / 2, 0]),
    size: [2 * side, thickness, 2 * front],
    turn: turnOf(chair),
  };
};

const lineOf = (...points: Tube): Polyline => ({ kind: 'polyline', points, radius: TUBE_RADIUS });

/** Each edge is a line of its own, so that the pen meets the legs at the corners instead of rounding them. */
const edgesOf = ({ corners }: Polygon): Polyline[] =>
  corners.map((corner, i) => lineOf(corner, corners[(i + 1) % corners.length] as Vec3));

/**
 * A picture shows one line for each tube and the edges of the seat: the two sides of a tube would run together.
 * In the 3D model the tubes end inside the seat, so that no two faces lie in one plane and flicker.
 */
export const chairShapes: PropModule<'chair'> = (chair) => {
  const seat = seatOf(chair);
  const inside = chair.seatHeight - seat.size[1] / 2;
  return {
    drawn: [
      ...edgesOf(boxTop(seat)),
      ...tubesOf(chair, chair.seatHeight).map((tube) => lineOf(...tube)),
    ],
    solid: [
      seat,
      ...tubesOf(chair, inside).map(([from, to]) => ({ kind: 'cylinder', from, to, radius: TUBE_RADIUS }) as const),
    ],
  };
};
