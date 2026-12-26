import { type Ellipsoid, touchPoint, type Vec3 } from '@franzenzenhofer/asanakit-engine';

/** Directions round and along an ellipsoid: a head made of these points is nowhere a thousandth of a stature too small. */
const ROUND = 16;
const ALONG = 8;

/** The poles first, so that a figure that stands or lies level has its lowest points among them. */
const DIRECTIONS: readonly Vec3[] = [
  [0, 1, 0],
  [0, -1, 0],
  ...Array.from({ length: ALONG - 1 }, (_, i) => ((i + 1) * Math.PI) / ALONG).flatMap((down) =>
    Array.from({ length: ROUND }, (_, i): Vec3 => {
      const around = (i * 2 * Math.PI) / ROUND;
      return [Math.sin(down) * Math.cos(around), Math.cos(down), Math.sin(down) * Math.sin(around)];
    }),
  ),
];

/** The surface of an ellipsoid as points, for a physics engine that knows corners and nothing round. */
export const surfacePoints = (ellipsoid: Ellipsoid): Vec3[] => DIRECTIONS.map((direction) => touchPoint([ellipsoid], direction));
