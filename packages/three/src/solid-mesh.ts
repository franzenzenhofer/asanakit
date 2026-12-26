/** The mesh of a convex body: a few ellipsoids and everything between them, such as a tapered limb, a palm or a head. */
import { BufferAttribute, BufferGeometry, type Material, Mesh, Quaternion, SphereGeometry, Vector3 } from 'three';
import { type Ellipsoid, type Quat, rotationTo, touchPoint, type Vec3 } from '@franzenzenhofer/asanakit-engine';

/**
 * How many directions a surface is measured in, round its axis and along it. An odd number along it: then no direction
 * is square to a limb, where its two ends reach equally far. Fixed, so that the same body always exports identical bytes.
 */
const SEGMENTS = { round: 16, along: 11 } as const;

/** The head is the largest round part, and its outline is a line one looks at. */
const HEAD_SEGMENTS = { round: 32, along: 21 } as const;

export interface SolidLook {
  /** How far outside the body the surface lies. */
  readonly margin?: number;
  /**
   * `inside` turns the faces round, so that only the far side is seen. Round a body a little smaller it is a line along
   * its outline, from every side. It is made in the mesh, not in the material, so a model file has it too.
   */
  readonly shows?: 'outside' | 'inside';
  /** Only the half that looks to the back of the ellipsoid's own frame. */
  readonly half?: 'back';
}

const AXIS: Vec3 = [0, 1, 0];

/** The poles of the measured directions lie at the two ends of the body. A single ellipsoid has a frame of its own. */
const frameOf = (ellipsoids: readonly Ellipsoid[]): Quat => {
  const [first, last] = [ellipsoids[0], ellipsoids.at(-1)];
  if (first === undefined || last === undefined) throw new Error('No ellipsoids, so there is no body');
  const along = new Vector3(...last.centre).sub(new Vector3(...first.centre));
  return along.length() === 0 ? first.orientation : rotationTo(AXIS, along.normalize().toArray());
};

/** A round ball of directions. In three.js its back half, away from +z, begins at half a turn. */
const directionsOf = (ellipsoids: readonly Ellipsoid[], half: 'back' | undefined): SphereGeometry => {
  const { round, along } = ellipsoids.length === 1 ? HEAD_SEGMENTS : SEGMENTS;
  return half === 'back' ? new SphereGeometry(1, round, along, Math.PI, Math.PI) : new SphereGeometry(1, round, along);
};

/** The same triangles, each gone round the other way. */
export const turnedRound = (corners: readonly number[]): number[] =>
  corners.map((_, i) => corners[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1] as number);

const surfaceOf = (ellipsoids: readonly Ellipsoid[], { margin = 0, shows = 'outside', half }: SolidLook): BufferGeometry => {
  const ball = directionsOf(ellipsoids, half);
  const { position } = ball.attributes;
  const turn = new Quaternion(...frameOf(ellipsoids));
  const origin = new Vector3(...(ellipsoids[0] as Ellipsoid).centre);
  const directions = Array.from({ length: position?.count ?? 0 }, (_, i) =>
    new Vector3().fromBufferAttribute(position as BufferAttribute, i).normalize().applyQuaternion(turn));
  const points = directions.map((direction) =>
    new Vector3(...touchPoint(ellipsoids, direction.toArray())).addScaledVector(direction, margin).sub(origin));
  const outward = shows === 'outside' ? 1 : -1;
  const corners = Array.from(ball.index?.array ?? []);

  const surface = new BufferGeometry();
  surface.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap((point) => point.toArray())), 3));
  surface.setAttribute('normal', new BufferAttribute(new Float32Array(directions.flatMap((d) => d.multiplyScalar(outward).toArray())), 3));
  surface.setIndex(shows === 'outside' ? corners : turnedRound(corners));
  return surface;
};

export const solidMesh = (ellipsoids: readonly Ellipsoid[], material: Material, look: SolidLook = {}): Mesh => {
  const mesh = new Mesh(surfaceOf(ellipsoids, look), material);
  mesh.position.set(...(ellipsoids[0] as Ellipsoid).centre);
  return mesh;
};
