import {
  bodyPieces,
  type BodyPiece,
  bodyPoint,
  HEEL,
  lowestHeight,
  moveSkeleton,
  type PoseSpec,
  type Quat,
  type Skeleton,
  solvePose,
  type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import type { ColliderDesc, RapierApi, World } from './rapier-types.js';
import { surfacePoints } from './surface-points.js';
import { rapier } from './world.js';

/**
 * Realistic positioning, when necessary: drop the solved figure onto the
 * ground plane and let a mature physics engine (Rapier) find where it rests.
 *
 * The whole skeleton is ONE compound rigid body, made of the convex pieces of
 * the body table - so the authored pose is preserved exactly; only the figure's
 * position and orientation change. That is precisely what the kinematic
 * grounding (translate min-y to 0) gets wrong when the lowest vertex is not a
 * real support surface.
 *
 * Determinism: fixed timestep, fixed iteration order, a fresh world per call.
 * Rapier is run-to-run deterministic on the same machine; settled output is
 * never byte-compared across machines.
 */
const TIMESTEP = 1 / 240;
const MAX_STEPS = 2400;
const DROP_HEIGHT = 0.01;
/** Rapier lets resting shapes sink into each other by one to two thousandths. */
const REST_TOLERANCE = 0.005;

/** Where the figure is put on the floor of the physics world, and how big it is there: one unit tall, like the rig. */
interface Place {
  /** This point of the figure's own space is the origin of the physics world: under the hip, as low as the body reaches. */
  readonly origin: Vec3;
  readonly scale: number;
}

const lowestPoint = (skeleton: Skeleton): number =>
  Math.min(...bodyPieces(skeleton).map(({ ellipsoids }) => lowestHeight(ellipsoids)));

/** Measured at the body and not at its joints: a knee or a back that began inside the floor would be thrown up by it. */
const placeOf = (skeleton: Skeleton): Place => {
  const [x, , z] = skeleton.landmarks.hipCenter;
  return { origin: [x, lowestPoint(skeleton), z], scale: skeleton.scale };
};

/** One piece of the body, as points of its surface in the physics world: x, y, z, x, y, z. */
type Cloud = Float32Array;

const cloudOf = (points: readonly Vec3[], { origin, scale }: Place): Cloud =>
  new Float32Array(points.flatMap((point) => point.map((value, axis) => (value - (origin[axis] as number)) / scale)));

interface Motion {
  readonly rotation: Quat;
  readonly shift: Vec3;
}

const worldWithFloor = (R: RapierApi): World => {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = TIMESTEP;
  // The floor: a static half-space would do, but a wide thin box keeps every
  // solver code path in the well-trodden convex-vs-convex case.
  const ground = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -0.05, 0));
  world.createCollider(R.ColliderDesc.cuboid(50, 0.05, 50).setFriction(0.9), ground);
  return world;
};

/**
 * A figure stands on its soles from the back of the heel to the toes. The heel of the body table is round, and without the
 * point where a real one ends, the line of the weight of a standing figure runs just behind what it stands on.
 */
const surfaceOf = ({ bone, ellipsoids }: BodyPiece, { bones, scale }: Skeleton): Vec3[] => {
  const isFoot = bone === 'footL' || bone === 'footR';
  return [...ellipsoids.flatMap(surfacePoints), ...(isFoot ? [bodyPoint(bones[bone], HEEL, scale)] : [])];
};

const colliderOf = (R: RapierApi, cloud: Cloud): ColliderDesc =>
  R.ColliderDesc.convexHull(cloud).setFriction(0.9).setRestitution(0);

/** Let the pieces, as one stiff body, fall the last hundredth onto the floor, and say how they moved. */
const fall = (R: RapierApi, pieces: readonly Cloud[]): Motion => {
  const world = worldWithFloor(R);
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(0, DROP_HEIGHT, 0)
      .setLinearDamping(0.15)
      .setAngularDamping(0.4),
  );

  for (const piece of pieces) world.createCollider(colliderOf(R, piece), body);

  for (let i = 0; i < MAX_STEPS && !body.isSleeping(); i++) world.step();

  const t = body.translation();
  const r = body.rotation();
  world.free();
  return { rotation: [r.x, r.y, r.z, r.w], shift: [t.x, t.y, t.z] };
};

const NO_TURN: Quat = [0, 0, 0, 1];

/** The motion of the physics world, made by the skeleton in its own space and size. */
const moved = (skeleton: Skeleton, { origin, scale }: Place, { rotation, shift }: Motion): Skeleton => {
  const back: Vec3 = [-origin[0], -origin[1], -origin[2]];
  const onFloor: Vec3 = [origin[0] + scale * shift[0], scale * shift[1], origin[2] + scale * shift[2]];
  return moveSkeleton(moveSkeleton(skeleton, NO_TURN, back), rotation, onFloor);
};

/**
 * Where the figure starts does not matter: it is set down on the floor under the place where it is, however high,
 * low or far away that was, and at one size for all figures. Only the last hundredth is a fall. So it can neither
 * start inside the floor nor miss it. Should it still not lie on the floor in the end, that is an error.
 */
export const settleSkeleton = async (skeleton: Skeleton): Promise<Skeleton> => {
  const place = placeOf(skeleton);
  const pieces = bodyPieces(skeleton).map((piece) => cloudOf(surfaceOf(piece, skeleton), place));
  const motion = fall(await rapier(), pieces);
  const settled = moved(skeleton, place, motion);
  const gap = lowestPoint(settled) / place.scale;
  if (Math.abs(gap) <= REST_TOLERANCE) return settled;
  throw new Error(`The figure does not come to rest on the floor: its lowest point ends ${gap} of its height above it.`);
};

/** Solve a pose, then let the figure come to rest on the floor. */
export const settlePose = (pose: PoseSpec): Promise<Skeleton> => settleSkeleton(solvePose(pose));
