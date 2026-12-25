/**
 * What every prop is made of: three simple shapes in WORLD SPACE. A prop only says which shapes it consists of.
 * One projector (`render/props.ts`) draws them for every camera, and one builder (`packages/three`) makes the meshes,
 * so a new prop needs no drawing code of its own.
 */
import { rotateVec3, type Quat } from '../core/quat.js';
import { add3, type Vec3 } from '../core/vec3.js';

/** A flat face with straight edges. Its corners lie in one plane, and none of them points inward. */
export interface Polygon {
  readonly kind: 'polygon';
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

export type Primitive = Polygon | Box | Polyline;

/** From the box's own axes, measured from its centre, into the world. */
export const pointOnBox = ({ centre, turn }: Box, own: Vec3): Vec3 => add3(centre, rotateVec3(turn, own));

export interface BoxFace {
  /** Points out of the box. */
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

export const boxFaces = (box: Box): BoxFace[] => {
  const [width, height, depth] = box.size;
  return FACES.flatMap((inHalves) =>
    [1, -1].map((side): BoxFace => ({
      normal: rotateVec3(box.turn, inHalves(side, [0, 0])),
      corners: ROUND.map((corner) => {
        const [x, y, z] = inHalves(side, corner);
        return pointOnBox(box, [(x * width) / 2, (y * height) / 2, (z * depth) / 2]);
      }),
    })),
  );
};
