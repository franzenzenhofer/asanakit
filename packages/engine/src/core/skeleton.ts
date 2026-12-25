import { HEAD_CENTRE_ALONG } from './body.js';
import { jointQuat, sphereDir } from './joints.js';
import { DEFAULT_RIG } from './rig.js';
import { axisAngleDeg, mulQuat, rotateVec3, rotationTo, yawPitchRollDeg, type Quat } from './quat.js';
import type {
  BoneDef,
  BoneId,
  BoneSegment,
  Bounds3,
  KinematicPose,
  LandmarkId,
  Rig,
  Skeleton,
} from './types.js';
import { add3, lerp3, scale3, type Vec3 } from './vec3.js';

const assertKnownJoints = (pose: KinematicPose, rig: Rig): void => {
  const known = new Set<string>(rig.bones.map((b) => b.id));
  const names = [...Object.keys(pose.joints), ...Object.keys(pose.world)];
  for (const joint of names) {
    if (!known.has(joint)) {
      throw new Error(`Unknown bone "${joint}". Known bones: ${[...known].sort().join(', ')}`);
    }
  }
};

/** Where a bone begins: the start or the end of the bone it hangs off. */
const originOf = (bone: BoneDef, parent: BoneSegment | null, pose: KinematicPose): Vec3 => {
  if (parent === null) return pose.root.position;
  return bone.attach === 'start' ? parent.start : parent.end;
};

/**
 * A `world` override aims the bone at an absolute direction, whatever its
 * parent does - which is how a human (or a model) actually thinks about a
 * posture: "the front thigh points down and forward", not "rotate the hip 60
 * degrees from neutral". The orientation is the shortest arc from rest, plus
 * any requested twist about the target direction; children hang off it.
 */
export const worldOrientation = (bone: BoneDef, target: NonNullable<KinematicPose['world'][BoneId]>): Quat => {
  const dir = sphereDir(target);
  const swing = rotationTo(bone.dir, dir);
  const twist = target.twist ?? 0;
  return twist === 0 ? swing : mulQuat(axisAngleDeg(dir, twist), swing);
};

const solveBone = (
  bone: BoneDef,
  solved: Record<BoneId, BoneSegment>,
  pose: KinematicPose,
  rootQuat: Quat,
): BoneSegment => {
  const parent = bone.parent === null ? null : solved[bone.parent];
  if (bone.parent !== null && parent === undefined) {
    throw new Error(`Bone "${bone.id}" is listed before its parent "${bone.parent}"`);
  }

  const override = pose.world[bone.id];
  const parentQuat = parent === null || parent === undefined ? rootQuat : parent.orientation;
  const orientation =
    override === undefined
      ? mulQuat(parentQuat, jointQuat(bone, pose.joints[bone.id] ?? 0))
      : worldOrientation(bone, override);

  const start = originOf(bone, parent ?? null, pose);
  const length = bone.length * pose.root.scale;

  return {
    id: bone.id,
    start,
    end: add3(start, rotateVec3(orientation, scale3(bone.dir, length))),
    orientation,
    length,
    side: bone.side,
    group: bone.group,
  };
};

/**
 * Where each landmark lives on the skeleton: which bone, and which end of it.
 *
 * This is a table and not twenty-two expressions because something else needs to
 * read it backwards. A landmark that is a bone's END is a JOINT you can take hold
 * of and drag: pulling the knee is exactly aiming the thigh, and everything below
 * the knee comes along on its own, because that is what forward kinematics is.
 * `boneEndingAt` is that question, answered from this same table - so the thing
 * you grab and the thing that moves can never disagree.
 */
const LANDMARK_AT: Record<LandmarkId, { readonly bone: BoneId; readonly at: 'start' | 'end' | 'headCentre' }> = {
  hipCenter: { bone: 'pelvis', at: 'start' },
  waist: { bone: 'pelvis', at: 'end' },
  chest: { bone: 'thorax', at: 'end' },
  neckBase: { bone: 'neck', at: 'start' },
  headCenter: { bone: 'head', at: 'headCentre' },
  headTop: { bone: 'head', at: 'end' },
  shoulderL: { bone: 'clavicleL', at: 'end' },
  elbowL: { bone: 'upperArmL', at: 'end' },
  wristL: { bone: 'forearmL', at: 'end' },
  handTipL: { bone: 'handL', at: 'end' },
  shoulderR: { bone: 'clavicleR', at: 'end' },
  elbowR: { bone: 'upperArmR', at: 'end' },
  wristR: { bone: 'forearmR', at: 'end' },
  handTipR: { bone: 'handR', at: 'end' },
  hipJointL: { bone: 'hipL', at: 'end' },
  kneeL: { bone: 'thighL', at: 'end' },
  ankleL: { bone: 'shinL', at: 'end' },
  toeL: { bone: 'footL', at: 'end' },
  hipJointR: { bone: 'hipR', at: 'end' },
  kneeR: { bone: 'thighR', at: 'end' },
  ankleR: { bone: 'shinR', at: 'end' },
  toeR: { bone: 'footR', at: 'end' },
};

/**
 * The bone a joint moves when you take hold of it. Null for the few landmarks
 * that are not the end of anything - you cannot drag the top of a head anywhere
 * the head is not already going.
 */
export const boneEndingAt = (landmark: LandmarkId): BoneId | null => {
  const source = LANDMARK_AT[landmark];
  return source.at === 'end' ? source.bone : null;
};

const landmarkFor = (bone: BoneId, at: 'start' | 'end'): LandmarkId | null =>
  (Object.entries(LANDMARK_AT).find(([, source]) => source.bone === bone && source.at === at)?.[0] as
    | LandmarkId
    | undefined) ?? null;

/**
 * The two joints a bone hangs between: the one it swings AROUND and the one it
 * carries. A thigh swings around the hip joint and carries the knee - so from a
 * thigh you can step either way along the body, which is how anyone actually
 * thinks about a skeleton.
 *
 * The far joint is not the bone's own landmark: a thigh starts where the hip bone
 * ENDS. So it is looked up through the rig, from the parent it attaches to.
 */
export const jointsOfBone = (
  bone: BoneId,
  rig: Rig = DEFAULT_RIG,
): { readonly base: LandmarkId | null; readonly tip: LandmarkId | null } => {
  const def = rig.bones.find((b) => b.id === bone);
  const parent = def?.parent ?? null;
  const base = parent === null ? null : landmarkFor(parent, def?.attach ?? 'end');
  return { base, tip: landmarkFor(bone, 'end') };
};

const landmarksOf = (b: Record<BoneId, BoneSegment>): Record<LandmarkId, Vec3> =>
  Object.fromEntries(
    Object.entries(LANDMARK_AT).map(([id, { bone, at }]) => {
      const segment = b[bone];
      return [id, at === 'headCentre' ? lerp3(segment.start, segment.end, HEAD_CENTRE_ALONG) : segment[at]];
    }),
  ) as Record<LandmarkId, Vec3>;

const boundsOf = (points: readonly Vec3[]): Bounds3 => ({
  minX: Math.min(...points.map((p) => p[0])),
  maxX: Math.max(...points.map((p) => p[0])),
  minY: Math.min(...points.map((p) => p[1])),
  maxY: Math.max(...points.map((p) => p[1])),
  minZ: Math.min(...points.map((p) => p[2])),
  maxZ: Math.max(...points.map((p) => p[2])),
});

const lift = (bone: BoneSegment, dy: number): BoneSegment =>
  dy === 0
    ? bone
    : { ...bone, start: add3(bone.start, [0, dy, 0]), end: add3(bone.end, [0, dy, 0]) };

/** Turn and then shift a solved figure as one stiff body. The posture stays as it is. */
export const moveSkeleton = (skeleton: Skeleton, rotation: Quat, shift: Vec3): Skeleton => {
  const move = (point: Vec3): Vec3 => add3(rotateVec3(rotation, point), shift);
  const bones = Object.fromEntries(
    Object.entries(skeleton.bones).map(([id, bone]) => [
      id,
      { ...bone, start: move(bone.start), end: move(bone.end), orientation: mulQuat(rotation, bone.orientation) },
    ]),
  ) as Record<BoneId, BoneSegment>;
  const landmarks = Object.fromEntries(
    Object.entries(skeleton.landmarks).map(([id, point]) => [id, move(point)]),
  ) as Record<LandmarkId, Vec3>;
  const bounds = boundsOf(Object.values(bones).flatMap((b) => [b.start, b.end]));
  return { ...skeleton, bones, landmarks, bounds, height: bounds.maxY - bounds.minY };
};

/**
 * Forward kinematics: turn a pose (joint rotations about anatomical axes) into
 * world-space bone segments, named landmarks and bounds. Pure and
 * deterministic - the same pose always yields byte-identical geometry.
 */
export const solveSkeleton = (pose: KinematicPose, rig: Rig): Skeleton => {
  assertKnownJoints(pose, rig);

  const rootQuat = yawPitchRollDeg(pose.root.yaw, pose.root.pitch, pose.root.roll);
  const raw = {} as Record<BoneId, BoneSegment>;
  for (const bone of rig.bones) raw[bone.id] = solveBone(bone, raw, pose, rootQuat);

  const rawPoints = Object.values(raw).flatMap((b) => [b.start, b.end]);
  const dy = pose.grounded ? -boundsOf(rawPoints).minY : 0;

  const bones = Object.fromEntries(
    Object.entries(raw).map(([id, bone]) => [id, lift(bone, dy)]),
  ) as Record<BoneId, BoneSegment>;

  const landmarks = landmarksOf(bones);
  const bounds = boundsOf(Object.values(bones).flatMap((b) => [b.start, b.end]));

  return {
    rig,
    scale: pose.root.scale,
    bones,
    landmarks,
    bounds,
    height: bounds.maxY - bounds.minY,
  };
};
