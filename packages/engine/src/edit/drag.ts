/**
 * Posing by hand: a finger pulls a landmark of the figure, and the body follows as a body does.
 *
 * The target is a point of the room, as the solved figure stands in it. A grounded figure stands on its lowest point, so no
 * pull lifts it or lets it fall: a hand stops at the floor, and the only foot on the floor stays there.
 */
import { conjugateQuat, rotateVec3 } from '../core/quat.js';
import { mirrorId, type LandmarkId, type Skeleton } from '../core/types.js';
import { add3, sub3, type Vec3 } from '../core/vec3.js';
import { mirrorPose, requireWhole, type PoseSpecInput } from '../format/index.js';
import { figureOf, setBoneMode } from './bone.js';
import { NOISE } from './farthest.js';
import { pullHead, type HeadPoint } from './drag-head.js';
import { pullHips } from './drag-hips.js';
import { pullLimb } from './drag-limb.js';
import { LIMB_BONES, LIMB_JOINTS, limbPointOf, lowestOf, pulledPoint, type LimbRoot, type PulledJoint } from './limb.js';
import { inRoomAfter, keepsLying, keepsPlanted, postureOf, supportWithout, wayToMat, type Posture } from './posture.js';
import { limbOf } from './read-limb.js';
import { withLimb } from './whole-degrees.js';

/** A bone that turns by more than this between two pictures is seen to jump. */
const NO_JUMP = 15;

/** What a finger can take hold of: hands and elbows, feet and knees, the hips and the head. */
export type DragLandmark =
  | `${'elbow' | 'wrist' | 'handTip' | 'knee' | 'ankle' | 'toe'}${'L' | 'R'}`
  | 'hipCenter' | 'hipJointL' | 'hipJointR' | 'headTop' | 'headCenter';

export interface DragOptions {
  /** The landmarks that stay in their place, unless they are what is pulled. Without it: the floor contacts of the pose. */
  readonly planted?: readonly LandmarkId[];
  /**
   * The pose from which this pull began. What is planted keeps the place it has there, however many calls the pull takes: whole
   * degrees move it a little in each of them. Without it, the place it has in the pose that is given.
   */
  readonly start?: PoseSpecInput;
  /** Pull the same landmark of the other side as well, the mirrored way. Hips and head have no other side. */
  readonly bothSides?: boolean;
  /** The most any bone turns in this call, in degrees: 15 unless it says otherwise. */
  readonly maxTurn?: number;
}

interface Pull {
  readonly landmark: DragLandmark;
  readonly target: Vec3;
  readonly planted: readonly LandmarkId[];
  /** Where the planted landmarks belong. */
  readonly places: Skeleton['landmarks'];
  readonly bothSides: boolean;
  readonly maxTurn: number;
}

/** The joint of the pulled limb that is planted itself. Whoever pulls a hand or foot has let go of it, both of its landmarks. */
const heldIn = (root: LimbRoot, joint: PulledJoint, planted: readonly LandmarkId[]): 'middle' | 'wrist' | null => {
  const [middle, wrist, tip] = LIMB_JOINTS[root];
  if (joint !== 'middle') return planted.includes(middle) ? 'middle' : null;
  return planted.includes(wrist) || planted.includes(tip) ? 'wrist' : null;
};

const pulledLimb = (given: Posture, root: LimbRoot, joint: PulledJoint, { target, planted, bothSides, maxTurn }: Pull): PoseSpecInput => {
  const held = heldIn(root, joint, planted);
  const hand = LIMB_BONES[root][2];
  // A hand that is held in the room must not hang on the forearm by joint angles.
  const posture = held === 'wrist' && given.aim[hand] === undefined ? postureOf(setBoneMode(given.pose, hand, 'aim')) : given;
  const { skeleton, aim, toRoot } = posture;
  const limb = limbOf(posture, root);
  const moving = bothSides ? [...LIMB_BONES[root], ...LIMB_BONES[mirrorId(root)]] : LIMB_BONES[root];
  const { floor, rest } = supportWithout(posture, moving);
  const mat = wayToMat(posture, moving, LIMB_JOINTS[root]);
  // Whoever puts a hand on the floor means the floor on which the body lies.
  const toFloor = target[1] - (pulledPoint(limb, joint)[1] - lowestOf(limb)) <= floor.above + NOISE ? mat : 0;
  const next = inRoomAfter(sub3(target, [0, toFloor, 0]), rest, (to) => {
    const pull = { joint, target: to, held, floor: { ...floor, above: floor.above - mat }, stature: skeleton.scale, maxTurn };
    const result = pullLimb(limb, pull, toRoot, aim[hand] === undefined ? 'along' : 'aimed');
    return result === null ? null : { result, lowest: lowestOf(result.limb) };
  });
  if (next === null) return given.pose;
  const pose = withLimb(posture.pose, next);
  const own = bothSides ? [...LIMB_JOINTS[root], ...LIMB_JOINTS[mirrorId(root)]] : LIMB_JOINTS[root];
  const stays = keepsPlanted(posture.skeleton, pose, LIMB_JOINTS[root].filter((id) => held !== null && planted.includes(id)))
    && keepsLying(posture.skeleton, pose, planted.filter((id) => !own.includes(id)), toFloor);
  return stays ? pose : given.pose;
};

const isHeadPoint = (landmark: DragLandmark): landmark is HeadPoint => landmark === 'headTop' || landmark === 'headCenter';

const pulled = (posture: Posture, pull: Pull): PoseSpecInput => {
  const { landmark, target } = pull;
  if (isHeadPoint(landmark)) return pullHead(posture, landmark, pull);
  const point = limbPointOf(landmark);
  if (point === null) return pullHips(posture, sub3(target, posture.skeleton.landmarks[landmark]), pull);
  return pulledLimb(posture, point.root, point.joint, pull);
};

/** The other side of a figure alone: nothing else of the pose has a say in a pull. */
export const mirroredFigure = (pose: PoseSpecInput): PoseSpecInput =>
  ({ ...pose, figure: mirrorPose({ asanakit: pose.asanakit, kind: pose.kind, id: pose.id, name: pose.name, figure: figureOf(pose) }).figure });

/**
 * The same pull on the other side. The pose is mirrored for it and back, so it is the same calculation: a pose that is alike
 * on both sides stays so to the last number. `way` is seen from the root, which is where left and right are mirrored.
 */
const pulledOnOtherSide = (pose: PoseSpecInput, way: Vec3, pull: Pull): PoseSpecInput => {
  const posture = postureOf(mirroredFigure(pose));
  const target = add3(posture.skeleton.landmarks[pull.landmark], rotateVec3(conjugateQuat(posture.toRoot), way));
  const next = pulled(posture, { ...pull, target, planted: pull.planted.map(mirrorId) });
  return next === posture.pose ? pose : mirroredFigure(next);
};

/**
 * The pose with one landmark pulled to a point in the room, or as near to it as a body gets, and the same pose if it gets no
 * nearer. Elbow and knee follow the hand and the foot and stay nearest to where they are; the hips move over the planted hands
 * and feet; the head turns on the neck. No joint gets further out of its range than it was. Directions are written in whole degrees.
 *
 * No bone turns by more than `maxTurn` degrees in one call, so the figure never jumps. For a drag, call it for every picture
 * with the last pose, and go on after the finger rests until the same pose comes back. To get there in one call, give 180.
 */
export const dragLandmark = (
  pose: PoseSpecInput,
  landmark: DragLandmark,
  target: Vec3,
  { planted = pose.contact ?? [], start = pose, bothSides = false, maxTurn = NO_JUMP }: DragOptions = {},
): PoseSpecInput => {
  requireWhole(pose, 'a pull');
  const posture = postureOf(pose);
  const twin = bothSides && mirrorId(landmark) !== landmark && !landmark.startsWith('hipJoint');
  const { landmarks: places } = start === pose ? posture.skeleton : postureOf(start).skeleton;
  const pull: Pull = { landmark, target, planted, places, bothSides: twin, maxTurn };
  const next = pulled(posture, pull);
  if (!twin) return next;
  // A hand that went down onto the mat under a lying body raises the body, and the other hand with it. The floor stays where it is.
  const raised = postureOf(next).skeleton.landmarks.hipCenter[1] - posture.skeleton.landmarks.hipCenter[1];
  const way = sub3(sub3(target, posture.skeleton.landmarks[landmark]), [0, raised, 0]);
  return pulledOnOtherSide(next, rotateVec3(posture.toRoot, way), pull);
};
