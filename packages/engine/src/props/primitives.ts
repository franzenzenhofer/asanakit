/**
 * What every prop is made of: five simple shapes in WORLD SPACE. A prop only says which shapes it consists of.
 * One projector (`render/props.ts`) draws them for every camera, and one builder (`packages/three`) makes the meshes,
 * so a new prop needs no drawing code of its own.
 */
import { rotateVec3, type Quat } from '../core/quat.js';
import { add3, cross3, normalize3, scale3, sub3, type Vec3 } from '../core/vec3.js';

/** A flat face with straight edges. Its corners lie in one plane, and none of them points inward. */
export interface Polygon {
  readonly kind: 'polygon';
  readonly corners: readonly Vec3[];
}

/**
 * A piece of the floor or of a wall. Its corners lie in one plane, none of them points inward, and they go round against
 * the clock as seen from its face. It never covers the figure, because an asana has to be readable from every camera: a
 * picture shows its outline alone, and in the 3D model it is a sheet that is seen only from the side the figure is on.
 */
export interface Surface {
  readonly kind: 'surface';
  readonly corners: readonly Vec3[];
}

export interface Box {
  readonly kind: 'box';
  readonly centre: Vec3;
  /** The full lengths along the box's own x, y and z, before the turn. */
  readonly size: Vec3;
  readonly turn: Quat;
}

/** An open line through points: a pen line on paper, a round cord of this radius in 3D. */
export interface Polyline {
  readonly kind: 'polyline';
  readonly points: readonly Vec3[];
  readonly radius: number;
}

/** A round body with flat ends, between the middles of the two ends. */
export interface Cylinder {
  readonly kind: 'cylinder';
  readonly from: Vec3;
  readonly to: Vec3;
  readonly radius: number;
}

export type Primitive = Polygon | Surface | Box | Polyline | Cylinder;

/** From the box's own axes, measured from its centre, into the world. */
export const pointOnBox = ({ centre, turn }: Box, own: Vec3): Vec3 => add3(centre, rotateVec3(turn, own));

/** A flat side of a solid. */
export interface Face {
  /** Points out of the solid. */
  readonly normal: Vec3;
  readonly corners: readonly Vec3[];
}

type Corner = readonly [number, number];

/** Once round a face, in halves of its two lengths. */
const ROUND: readonly Corner[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

/** The two faces across each axis: from a side (1 or -1) and a corner of the face to a point of the box, in halves. */
const FACES = [
  (side: number, [y, z]: Corner): Vec3 => [side, y, z],
  (side: number, [z, x]: Corner): Vec3 => [x, side, z],
  (side: number, [x, y]: Corner): Vec3 => [x, y, side],
] as const;

export const boxFaces = (box: Box): Face[] => {
  const [width, height, depth] = box.size;
  return FACES.flatMap((inHalves) =>
    [1, -1].map((side): Face => ({
      normal: rotateVec3(box.turn, inHalves(side, [0, 0])),
      corners: ROUND.map((corner) => {
        const [x, y, z] = inHalves(side, corner);
        return pointOnBox(box, [(x * width) / 2, (y * height) / 2, (z * depth) / 2]);
      }),
    })),
  );
};

/** The upper face alone, once round from its back edge to its front edge. */
export const boxTop = (box: Box): Polygon => {
  const [halfWidth, up, halfLength] = [box.size[0] / 2, box.size[1] / 2, box.size[2] / 2];
  return {
    kind: 'polygon',
    corners: [
      pointOnBox(box, [-halfWidth, up, -halfLength]),
      pointOnBox(box, [halfWidth, up, -halfLength]),
      pointOnBox(box, [halfWidth, up, halfLength]),
      pointOnBox(box, [-halfWidth, up, halfLength]),
    ],
  };
};

/** Enough corners that a circle looks round in the largest picture. */
export const ROUND_CORNERS = 32;

/** Two directions at right angles to the axis and to each other; the first one is level, unless the axis is upright. */
const acrossAxis = (axis: Vec3): readonly [Vec3, Vec3] => {
  const upright = Math.abs(axis[1]) > 0.9;
  const level = normalize3(cross3(upright ? [0, 0, 1] : [0, 1, 0], axis));
  return [level, cross3(level, axis)];
};

/**
 * The two flat ends: at `from`, then at `to`. Each is a circle, given as a polygon, and goes round against the clock as
 * seen from outside. The outline of the cylinder does so too; if they went opposite ways, a fill would leave the end out.
 */
export const cylinderEnds = ({ from, to, radius }: Cylinder): [Face, Face] => {
  const axis = normalize3(sub3(to, from));
  const [level, other] = acrossAxis(axis);
  const round = Array.from({ length: ROUND_CORNERS }, (_, i): Vec3 => {
    const angle = (i / ROUND_CORNERS) * Math.PI * 2;
    return add3(scale3(level, Math.cos(angle) * radius), scale3(other, Math.sin(angle) * radius));
  });
  const around = (middle: Vec3): Vec3[] => round.map((corner) => add3(middle, corner));
  return [
    { normal: sub3([0, 0, 0], axis), corners: around(from) },
    { normal: axis, corners: around(to).reverse() },
  ];
};

/** All faces of a cylinder: its two ends, and its round side as narrow flat strips from one end to the other. */
export const cylinderFaces = (cylinder: Cylinder): Face[] => {
  const [near, far] = cylinderEnds(cylinder);
  const others = [...far.corners].reverse();
  const strips = near.corners.map((corner, i): Face => {
    const next = (i + 1) % near.corners.length;
    const [a, b] = [near.corners[next] as Vec3, others[next] as Vec3];
    const outward = sub3(scale3(add3(corner, a), 0.5), cylinder.from);
    return { normal: normalize3(outward), corners: [corner, a, b, others[i] as Vec3] };
  });
  return [near, far, ...strips];
};
