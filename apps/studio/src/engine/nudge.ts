/**
 * The buttons that move a part of the body without pulling it: which movements there are for it, in plain words, and what one tap
 * does. A movement is offered only where its words are true and somebody can see what it does.
 */
import { channelsOf, jointAngle, jointName, rangeAt, ROM, turnJoint, type BoneId, type Channel, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { partsOf, withFooting, withSide, type PartId } from './drag.js';

/** Degrees in one tap. */
const STEP = 5;

export type Way = 'less' | 'more';

interface WayOfMovement {
  readonly word: string;
  /** The joint is at the end of its range. */
  readonly isAtLimit: boolean;
}

/** One movement of a joint and its way back. */
export interface Movement extends Readonly<Record<Way, WayOfMovement>> {
  readonly bone: BoneId;
  readonly channel: Channel;
}

export interface Joint {
  readonly name: string;
  readonly movements: readonly Movement[];
}

type Side = 'L' | 'R';
type Limb = 'hand' | 'elbow' | 'knee' | 'foot';
type LimbBone = 'upperArm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot';
type TrunkBone = 'pelvis' | 'spine' | 'thorax' | 'neck' | 'head';

/** The joints that move a hand, an elbow, a knee or a foot, the nearest first. */
const LIMB_BONES: Readonly<Record<Limb, readonly LimbBone[]>> = {
  hand: ['hand', 'forearm'], elbow: ['forearm', 'upperArm'], knee: ['shin', 'thigh'], foot: ['foot'],
};

/** What hangs on an elbow or a knee can come to the floor with it, or leave it. */
const ENDS: Partial<Record<Limb, Limb>> = { elbow: 'hand', knee: 'foot' };

const limbOf = (part: Exclude<PartId, 'head' | 'hips'>): { readonly limb: Limb; readonly side: Side } =>
  ({ limb: part.slice(0, -1) as Limb, side: part.slice(-1) as Side });

const bonesOf = (part: PartId): readonly BoneId[] => {
  if (part === 'head') return ['head', 'neck'];
  if (part === 'hips') return ['pelvis', 'spine', 'thorax'];
  const { limb, side } = limbOf(part);
  return LIMB_BONES[limb].map((bone) => `${bone}${side}` as const);
};

/** Farther out to the side than this an arm or a leg hardly goes forward: it spins in its place, or even goes back. */
const SIDEWAYS = 60;
/** Less bent than this, what hangs on a bone shows nothing of a turn about its length. */
const IN_LINE = 10;

type AngleOf = (bone: BoneId, channel: Channel) => number;

const angleOf = (pose: PoseSpecInput): AngleOf => (bone, channel) => jointAngle(pose, bone, channel).value;

const isSideways = (angle: AngleOf, bone: BoneId): boolean => Math.abs(angle(bone, 'abduct')) > SIDEWAYS;

/** A knee that is nearly straight locks the shin. It is free from the bend on with which the knee turns as far as any knee does. */
const isShinFree = (angle: AngleOf, shin: BoneId): boolean => rangeAt(shin, 'twist', angle(shin, 'flex'))?.max === ROM[shin].twist?.max;

/** The movements that are not offered everywhere, and where they are. */
const OFFERED: Partial<Record<`${LimbBone | TrunkBone}.${Channel}`, (angle: AngleOf, side: Side) => boolean>> = {
  'upperArm.flex': (angle, side) => !isSideways(angle, `upperArm${side}`),
  'upperArm.twist': (angle, side) => angle(`forearm${side}`, 'flex') >= IN_LINE,
  'forearm.twist': (angle, side) =>
    Math.hypot(angle(`hand${side}`, 'flex'), angle(`hand${side}`, 'abduct')) >= IN_LINE && !isSideways(angle, `upperArm${side}`),
  'thigh.flex': (angle, side) => !isSideways(angle, `thigh${side}`),
  'thigh.twist': (angle, side) => angle(`shin${side}`, 'flex') >= IN_LINE,
  'shin.twist': (angle, side) => isShinFree(angle, `shin${side}`),
  // The sole is not drawn: a foot is one line.
  'foot.twist': () => false,
  // The head shows how the neck turns, and has buttons for it.
  'neck.twist': () => false,
  // The lower back hardly turns at all.
  'spine.twist': () => false,
};

const isOffered = (angle: AngleOf, bone: BoneId, channel: Channel): boolean => {
  const offered = OFFERED[`${bone.replace(/[LR]$/, '') as LimbBone | TrunkBone}.${channel}`];
  return offered === undefined || offered(angle, bone.slice(-1) as Side);
};

const capital = (text: string): string => text.replace(/^./, (first) => first.toUpperCase());

/** Every joint that moves this part of the asana, with the movements that can be tapped. */
export const jointsAt = (pose: PoseSpecInput, part: PartId): readonly Joint[] => {
  const angle = angleOf(pose);
  const joints = new Map<string, Movement[]>();
  for (const bone of bonesOf(part)) {
    for (const channel of channelsOf(bone)) {
      const plain = ROM[bone][channel]?.plain;
      if (plain === undefined || !isOffered(angle, bone, channel)) continue;
      const { value, min, max } = jointAngle(pose, bone, channel);
      const name = capital(jointName(bone, channel));
      const less = { word: plain.negative, isAtLimit: value <= min };
      joints.set(name, [...(joints.get(name) ?? []), { bone, channel, less, more: { word: plain.positive, isAtLimit: value >= max } }]);
    }
  }
  return [...joints].map(([name, movements]) => ({ name, movements }));
};

export interface Nudge {
  readonly part: PartId;
  readonly movement: Movement;
  readonly way: Way;
  /** The other side moves along, the mirrored way. */
  readonly bothSides: boolean;
}

/** The part and what hangs on it: that is what a tap can take from the floor or put there. */
const movedWith = (part: PartId): readonly PartId[] => {
  if (part === 'head' || part === 'hips') return [];
  const { limb, side } = limbOf(part);
  const end = ENDS[limb];
  return end === undefined ? [part] : [part, `${end}${side}`];
};

/** The asana after one tap, or the same object when the joint does not go there. */
export const nudged = (pose: PoseSpecInput, { part, movement: { bone, channel }, way, bothSides }: Nudge): PoseSpecInput => {
  const next = turnJoint(pose, bone, channel, { by: way === 'more' ? STEP : -STEP, bothSides });
  if (next === pose) return pose;
  return withSide(withFooting(next, pose, partsOf({ part, bothSides }).flatMap(movedWith)), part);
};

const degrees = (angle: number): string => `${angle < 0 ? 'minus ' : ''}${Math.abs(angle)} ${Math.abs(angle) === 1 ? 'degree' : 'degrees'}`;

const CHANGES: Partial<Record<string, string>> = { Bend: 'bent more', Straighten: 'bent less' };

/** What a tap did, for the eye and the ear: "Left knee, bent less, 45 degrees." */
export const nudgeWords = (before: PoseSpecInput, after: PoseSpecInput, { part, movement, way, bothSides }: Nudge): string => {
  const { bone, channel } = movement;
  const name = capital(jointName(bone, channel));
  const angle = degrees(jointAngle(after, bone, channel).value);
  if (after === before) return `${name}, ${angle}. It does not go further that way.`;
  const { word } = movement[way];
  const [, twin] = partsOf({ part, bothSides });
  const also = twin === undefined ? '' : ` The ${twin.endsWith('L') ? 'left' : 'right'} side too.`;
  return `${name}, ${CHANGES[word] ?? word.toLowerCase()}, ${angle}.${also}`;
};
