import {
  bodyCapsules,
  type Capsule,
  moveSkeleton,
  type PoseSpec,
  type Quat,
  type Skeleton,
  solvePose,
  type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import type { RapierApi, RapierQuaternion, World } from './rapier-types.js';
import { rapier } from './world.js';

/**
 * Realistic positioning, when necessary: drop the solved figure onto the
 * ground plane and let a mature physics engine (Rapier) find where it rests.
 *
 * The whole skeleton is ONE compound rigid body - a capsule per bone, a short
 * thick one for the head - so the authored pose is preserved exactly; only the figure's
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

/** Rapier wants the rotation that turns the axis of its capsule, which is +y, to the direction of the bone. */
const quatOf = (dir: Vec3, R: RapierApi): RapierQuaternion => {
  const axis: Vec3 = [0, 1, 0];
  const cross: Vec3 = [
    axis[1] * dir[2] - axis[2] * dir[1],
    axis[2] * dir[0] - axis[0] * dir[2],
    axis[0] * dir[1] - axis[1] * dir[0],
  ];
  const dot = axis[0] * dir[0] + axis[1] * dir[1] + axis[2] * dir[2];
  if (dot < -0.999999) return new R.Quaternion(1, 0, 0, 0); // 180° about x
  const w = 1 + dot;
  const n = Math.hypot(cross[0], cross[1], cross[2], w);
  return new R.Quaternion(cross[0] / n, cross[1] / n, cross[2] / n, w / n);
};

/** Where the figure is put on the floor of the physics world, and how big it is there: one unit tall, like the rig. */
interface Place {
  /** This point of the figure's own space is the origin of the physics world: under the hip, at the lowest joint. */
  readonly origin: Vec3;
  readonly scale: number;
}

const placeOf = ({ landmarks, bounds, scale }: Skeleton): Place => ({
  origin: [landmarks.hipCenter[0], bounds.minY, landmarks.hipCenter[2]],
  scale,
});

const inPlace = (capsule: Capsule, { origin, scale }: Place): Capsule => ({
  ...capsule,
  centre: [
    (capsule.centre[0] - origin[0]) / scale,
    (capsule.centre[1] - origin[1]) / scale,
    (capsule.centre[2] - origin[2]) / scale,
  ],
  halfLength: capsule.halfLength / scale,
  radius: capsule.radius / scale,
});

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

/** Let the capsules, as one stiff body, fall the last hundredth onto the floor, and say how they moved. */
const fall = (R: RapierApi, capsules: readonly Capsule[]): Motion => {
  const world = worldWithFloor(R);
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(0, DROP_HEIGHT, 0)
      .setLinearDamping(0.15)
      .setAngularDamping(0.4),
  );

  for (const { centre, direction, halfLength, radius } of capsules) {
    world.createCollider(
      R.ColliderDesc.capsule(Math.max(halfLength, 1e-4), radius)
        .setTranslation(...centre)
        .setRotation(quatOf(direction, R))
        .setFriction(0.9)
        .setRestitution(0),
      body,
    );
  }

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

const lowestPoint = (skeleton: Skeleton): number =>
  Math.min(...bodyCapsules(skeleton).map(({ centre, direction, halfLength, radius }) =>
    centre[1] - Math.abs(direction[1]) * halfLength - radius));

/**
 * Where the figure starts does not matter: it is set down on the floor under the place where it is, however high,
 * low or far away that was, and at one size for all figures. Only the last hundredth is a fall. So it can neither
 * start inside the floor nor miss it. Should it still not lie on the floor in the end, that is an error.
 */
export const settleSkeleton = async (skeleton: Skeleton): Promise<Skeleton> => {
  const place = placeOf(skeleton);
  const motion = fall(await rapier(), bodyCapsules(skeleton).map((capsule) => inPlace(capsule, place)));
  const settled = moved(skeleton, place, motion);
  const gap = lowestPoint(settled) / place.scale;
  if (Math.abs(gap) <= REST_TOLERANCE) return settled;
  throw new Error(`The figure does not come to rest on the floor: its lowest point ends ${gap} of its height above it.`);
};

/** Solve a pose, then let the figure come to rest on the floor. */
export const settlePose = (pose: PoseSpec): Promise<Skeleton> => settleSkeleton(solvePose(pose));
