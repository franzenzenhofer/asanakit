/** How far the body as it is built here lies over a place on the skin. It is asked of the faces themselves, because they are what is seen. */
import { Box3, type Mesh, Ray, Sphere, Vector3 } from 'three';
import type { Over } from '@franzenzenhofer/asanakit-engine';

type Face = readonly [Vector3, Vector3, Vector3];

interface Surface {
  readonly box: Box3;
  readonly faces: readonly Face[];
  /** Four numbers for each face: the centre of a ball round it, and its radius squared. Most faces are ruled out by it. */
  readonly balls: Float64Array;
}

/** A hair more than the ball, so that a ray along its edge is not lost to the last bits. */
const WIDER = 1 + 1e-9;

const ballRound = (face: Face): number[] => {
  const { center, radius } = new Sphere().setFromPoints([...face]);
  return [...center.toArray(), radius ** 2 * WIDER];
};

const surfaceOf = ({ geometry, position }: Mesh): Surface => {
  const { index, attributes: { position: corners } } = geometry;
  if (corners === undefined || index === null) throw new Error('A part of the body has no faces');
  const places = Array.from({ length: corners.count }, (_, i) => new Vector3().fromBufferAttribute(corners, i).add(position));
  const at = (i: number): Vector3 => places[index.getX(i)] as Vector3;
  const faces = Array.from({ length: index.count / 3 }, (_, i): Face => [at(3 * i), at(3 * i + 1), at(3 * i + 2)]);
  return { box: new Box3().setFromPoints(places), faces, balls: Float64Array.from(faces.flatMap(ballRound)) };
};

/** How far along a ray it first meets a surface from outside. Infinity if it does not. */
const wayTo = ({ faces, balls }: Surface, ray: Ray, hit: Vector3): number => {
  const { origin, direction } = ray;
  let way = Infinity;
  for (let i = 0; i < faces.length; i += 1) {
    const x = (balls[4 * i] as number) - origin.x;
    const y = (balls[4 * i + 1] as number) - origin.y;
    const z = (balls[4 * i + 2] as number) - origin.z;
    const along = x * direction.x + y * direction.y + z * direction.z;
    if (x * x + y * y + z * z - along * along > (balls[4 * i + 3] as number)) continue;
    const [a, b, c] = faces[i] as Face;
    if (ray.intersectTriangle(a, b, c, true, hit) !== null) way = Math.min(way, hit.distanceTo(origin));
  }
  return way;
};

/** Asked from outside inward, so that the outermost face counts where the parts of a body reach into each other. */
export const overOn = (body: readonly Mesh[]): Over => {
  const surfaces = body.map(surfaceOf);
  const [point, hit, ray] = [new Vector3(), new Vector3(), new Ray()];
  return (place, outward, reach) => {
    point.set(...place);
    const around = surfaces.filter(({ box }) => box.containsPoint(point));
    if (around.length === 0) return 0;
    ray.direction.set(...outward).negate();
    ray.origin.copy(point).addScaledVector(ray.direction, -reach);
    return Math.max(0, ...around.map((surface) => reach - wayTo(surface, ray, hit)));
  };
};
