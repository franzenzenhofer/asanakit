import {
  bodyCapsules,
  moveSkeleton,
  type PoseSpec,
  type Skeleton,
  solvePose,
  type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import type { RapierApi, RapierQuaternion } from './rapier-types.js';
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

export const settleSkeleton = async (skeleton: Skeleton): Promise<Skeleton> => {
  const R = await rapier();
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = TIMESTEP;

  // The floor: a static half-space would do, but a wide thin box keeps every
  // solver code path in the well-trodden convex-vs-convex case.
  const ground = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -0.05, 0));
  world.createCollider(R.ColliderDesc.cuboid(50, 0.05, 50).setFriction(0.9), ground);

  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(0, DROP_HEIGHT, 0)
      .setLinearDamping(0.15)
      .setAngularDamping(0.4),
  );

  for (const { centre, direction, halfLength, radius } of bodyCapsules(skeleton)) {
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

  return moveSkeleton(skeleton, [r.x, r.y, r.z, r.w], [t.x, t.y, t.z]);
};

/** Solve a pose, then let the figure come to rest on the floor. */
export const settlePose = (pose: PoseSpec): Promise<Skeleton> => settleSkeleton(solvePose(pose));
