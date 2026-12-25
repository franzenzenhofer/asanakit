/**
 * The figure on the way from one to another.
 *
 * Every joint goes its way against the bone it hangs on, not against the root or the room: `jointWay` says how. A shin that
 * turned on its own in the room would come off the range of its knee, because the thigh turns another way meanwhile.
 *
 * A roll that a pose does not write comes out of a formula and says nothing about the body, so an arm can be drawn half a
 * turn away from where a body has it. Nobody sees it in the pose. On the way it would show, because the joints below it turn
 * back. So the way begins and ends at the rolls that `limb-fit.ts` finds, and is written with a `twist`.
 */
import { jointWay } from '../anatomy/joint-way.js';
import { limbRolls } from '../anatomy/limb-fit.js';
import { CHANNELS, ROM } from '../anatomy/rom.js';
import { tidyDeg } from '../core/angles.js';
import { axisAngleDeg, conjugateQuat, mulQuat, QUAT_IDENTITY, yawPitchRollOf, type Quat, type YawPitchRoll } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import type { AimDirection, BoneDef, BoneId, JointRotation } from '../core/types.js';
import { lerp3, type Vec3 } from '../core/vec3.js';
import { resolveFigure, type FigureSpec } from '../format/index.js';
import { writeJoint, type JointValueInput } from './joints.js';
import { anglesOfTurn, directionOfTurn } from './solved.js';

type Root = FigureSpec['root'];

/** Every bone but the pelvis, each after the bone it hangs on. */
const HANGING_BONES = DEFAULT_RIG.bones.flatMap(({ parent, ...bone }) => (parent === null ? [] : [{ ...bone, parent }]));

interface BodyTurns {
  /** How the pelvis is turned in the room, and with it the whole body. */
  readonly whole: Quat;
  /** How every other bone is turned against its parent, with the rolls of a body. */
  readonly joints: ReadonlyMap<BoneId, Quat>;
}

const bodyTurns = (figure: FigureSpec): BodyTurns => {
  const kinematics = resolveFigure(figure);
  const skeleton = solveSkeleton(kinematics, DEFAULT_RIG);
  const rolls = new Map(limbRolls(skeleton, kinematics.aim, DEFAULT_RIG).flatMap((limb) => [...limb.rolls]));
  const inRoom = new Map(DEFAULT_RIG.bones.map(({ id, dir }) =>
    [id, mulQuat(skeleton.bones[id].orientation, axisAngleDeg(dir, rolls.get(id) ?? 0))]));
  const joints = new Map(HANGING_BONES.map(({ id, parent }) =>
    [id, mulQuat(conjugateQuat(inRoom.get(parent) as Quat), inRoom.get(id) as Quat)]));
  return { whole: skeleton.bones.pelvis.orientation, joints };
};

const canBeWritten = (bone: BoneId, angles: JointRotation): boolean =>
  CHANNELS.every((channel) => angles[channel] === 0 || ROM[bone][channel] !== undefined);

/** How a bone is turned on the way, and whether one of the two poses gives it by a direction. */
interface TurnedBone {
  readonly inJoint: Quat;
  readonly inRoot: Quat;
  readonly aimed: boolean;
}

type Entry = readonly ['joints', BoneId, JointValueInput] | readonly ['aim', BoneId, AimDirection];

/**
 * A bone that neither pose aims stays one given by its joint. A turn about one axis can hold a trace of a movement the joint
 * lacks. Lint measures an aimed bone and leaves such a trace alone, but takes a written angle by its word.
 */
const entryOf = (bone: BoneId, { inJoint, inRoot, aimed }: TurnedBone): Entry => {
  const angles = anglesOfTurn(bone, inJoint);
  return !aimed && canBeWritten(bone, angles) ? ['joints', bone, writeJoint(angles)] : ['aim', bone, directionOfTurn(bone, inRoot)];
};

/** From the pelvis, which is turned like the root, outward: a direction counts from the root, so it needs every joint before it. */
const bonesBetween = (a: FigureSpec, b: FigureSpec, inJoint: (bone: BoneDef) => Quat): Pick<FigureSpec, 'joints' | 'aim'> => {
  const inRoot = new Map<BoneId, Quat>([['pelvis', QUAT_IDENTITY]]);
  const entries = HANGING_BONES.map((def) => {
    const { id, parent } = def;
    const turn = inJoint(def);
    const turned = mulQuat(inRoot.get(parent) as Quat, turn);
    inRoot.set(id, turned);
    return entryOf(id, { inJoint: turn, inRoot: turned, aimed: a.aim[id] !== undefined || b.aim[id] !== undefined });
  });
  const written = (map: Entry[0]): object =>
    Object.fromEntries(entries.flatMap(([kind, id, value]) => (kind === map && value !== undefined ? [[id, value]] : [])));
  return { joints: written('joints'), aim: written('aim') };
};

const FULL_TURN = 360;
const HALF_TURN = 180;

/** An angle on its way round the circle, the shorter way. Exactly opposite it goes the way the two numbers go. */
const angleBetween = (from: number, to: number, share: number): number => {
  const way = (to - from) % FULL_TURN;
  return from + (Math.abs(way) > HALF_TURN ? way - Math.sign(way) * FULL_TURN : way) * share;
};

/**
 * The whole body turns by its yaw, pitch and roll, each on its own way. So a body that is the same on both sides stays so: it
 * turns around and bends forward, and does not go over the side.
 */
const wholeTurnBetween = (from: Quat, to: Quat, share: number): YawPitchRoll => {
  const [a, b] = [yawPitchRollOf(from), yawPitchRollOf(to)];
  const between = (angle: keyof YawPitchRoll): number => tidyDeg(angleBetween(tidyDeg(a[angle]), tidyDeg(b[angle]), share));
  return { yaw: between('yaw'), pitch: between('pitch'), roll: between('roll') };
};

/** Where the hips are in the room. */
const hipsOf = (figure: FigureSpec): Vec3 => solveSkeleton(resolveFigure(figure), DEFAULT_RIG).landmarks.hipCenter;

/** Two figures that stand on the floor stand on it all the way. If one of them floats, the hips go in a straight line. */
const placeBetween = (a: FigureSpec, b: FigureSpec, share: number): Pick<FigureSpec, 'grounded'> & Pick<Root, 'position'> => {
  const grounded = a.grounded && b.grounded;
  const [from, to] = grounded ? [a.root.position, b.root.position] : [hipsOf(a), hipsOf(b)];
  return { grounded, position: [...lerp3(from, to, share)] };
};

/** The figure after a share of the way from `a` to `b`, which must be of one size. The turn of the pelvis is in its root. */
export const figureBetween = (a: FigureSpec, b: FigureSpec, share: number): FigureSpec => {
  const { grounded, position } = placeBetween(a, b, share);
  const [from, to] = [bodyTurns(a), bodyTurns(b)];
  const root = { position, ...wholeTurnBetween(from.whole, to.whole, share), scale: a.root.scale };
  const inJoint = (bone: BoneDef): Quat => jointWay(bone, from.joints.get(bone.id) as Quat, to.joints.get(bone.id) as Quat)(share);
  return { grounded, root, ...bonesBetween(a, b, inJoint) };
};
