import { CHANNELS, type Channel } from '../anatomy/rom.js';
import { radToDeg } from '../core/angles.js';
import { conjugateQuat, mulQuat, type Quat } from '../core/quat.js';
import { BONE_IDS, type BoneId } from '../core/types.js';
import { contentOf, poseInOneSpelling, poseSchema, type HistoryField, type PoseSpec, type PoseSpecInput } from '../format/index.js';
import { anglesAfter, anglesOfTurn, jointTurns, rootTurn } from './solved.js';

/**
 * Two turns this close, in degrees, are the same. Nobody sees a tenth of a degree: it moves the end of a leg by less than
 * two millimetres on a person. And a position written the other way, as `joints` or as `aim`, with one decimal is off by up to that.
 */
const SAME_TURN = 0.1;

/** The turn of a joint is at most the sum of its three movements, so of a joint that moved at least one passes this. */
const SAME_ANGLE = SAME_TURN / CHANNELS.length;

/** The fields that are compared, with their values: what counts for the hash, but for the heading and the turns of the figure. */
export type ComparedFields = Omit<PoseSpec, 'asanakit' | 'kind' | 'figure' | HistoryField> & {
  readonly 'figure.grounded': PoseSpec['figure']['grounded'];
  readonly 'figure.root.position': PoseSpec['figure']['root']['position'];
  readonly 'figure.root.scale': PoseSpec['figure']['root']['scale'];
};

/** A field that says something else. Values have their defaults filled in; `undefined` is a field that is not there. */
export type FieldDifference = {
  [Field in keyof ComparedFields]-?: {
    readonly type: 'field';
    readonly field: Field;
    readonly before: ComparedFields[Field];
    readonly after: ComparedFields[Field];
  };
}[keyof ComparedFields];

/** The whole figure is turned another way in the room. */
export interface TurnDifference {
  readonly type: 'turn';
  readonly before: Pick<PoseSpec['figure']['root'], 'yaw' | 'pitch' | 'roll'>;
  readonly after: Pick<PoseSpec['figure']['root'], 'yaw' | 'pitch' | 'roll'>;
}

/**
 * A joint that is bent or turned another way, in degrees against the parent bone, for one of its movements. `jointName`
 * has the word for the joint, and `ROM[bone][channel]` those for the movement.
 */
export interface JointDifference {
  readonly type: 'joint';
  /** The bone the joint moves: the shin for the knee. */
  readonly bone: BoneId;
  readonly channel: Channel;
  readonly before: number;
  /** Counted on from `before`, so it can pass 180: an arm that goes from 170 to 187 overhead. */
  readonly after: number;
}

export type PoseDifference = FieldDifference | TurnDifference | JointDifference;

/** The smallest turn that leads from one to the other, in degrees. */
const angleBetween = (a: Quat, b: Quat): number => {
  const [x, y, z, w] = mulQuat(conjugateQuat(a), b);
  return radToDeg(2 * Math.atan2(Math.hypot(x, y, z), Math.abs(w)));
};

/** Every field of a pose that is no turn of a bone or of the root, in the order of the format. */
const fieldsIn = (content: PoseSpecInput): [field: string, value: unknown][] =>
  Object.keys(poseSchema.shape).flatMap((key): [string, unknown][] => {
    if (key !== 'figure') return [[key, content[key as keyof PoseSpecInput]]];
    const { grounded, root } = content.figure ?? {};
    return [['figure.grounded', grounded], ['figure.root.position', root?.position], ['figure.root.scale', root?.scale]];
  });

/** Compared in the form that is hashed, and told as the pose has it. */
const fieldDifferences = (a: PoseSpec, b: PoseSpec): FieldDifference[] => {
  const [before, after] = [contentOf(a), contentOf(b)];
  const [hashedBefore, hashedAfter] = [before, after].map((content) => new Map(fieldsIn(poseInOneSpelling(content) as PoseSpecInput)));
  const afterwards = new Map(fieldsIn(after));
  return fieldsIn(before)
    .filter(([field]) => JSON.stringify(hashedBefore?.get(field)) !== JSON.stringify(hashedAfter?.get(field)))
    .map(([field, value]) => ({ type: 'field', field, before: value, after: afterwards.get(field) }) as FieldDifference);
};

const turnDifferences = (a: PoseSpec, b: PoseSpec): TurnDifference[] => {
  if (angleBetween(rootTurn(a.figure), rootTurn(b.figure)) <= SAME_TURN) return [];
  const anglesOf = ({ figure: { root: { yaw, pitch, roll } } }: PoseSpec): TurnDifference['before'] => ({ yaw, pitch, roll });
  return [{ type: 'turn', before: anglesOf(a), after: anglesOf(b) }];
};

/** Whether the joint moved is asked of its turn: one turn can be told in several angles, and all of them are the same position. */
const jointDifferences = (a: PoseSpec, b: PoseSpec): JointDifference[] => {
  const [turnsBefore, turnsAfter] = [jointTurns(a.figure), jointTurns(b.figure)];
  return BONE_IDS.flatMap((bone) => {
    const [turnBefore, turnAfter] = [turnsBefore.get(bone) as Quat, turnsAfter.get(bone) as Quat];
    if (angleBetween(turnBefore, turnAfter) <= SAME_TURN) return [];
    const before = anglesOfTurn(bone, turnBefore);
    const after = anglesAfter(bone, turnAfter, before);
    return CHANNELS.filter((channel) => Math.abs(after[channel] - before[channel]) > SAME_ANGLE)
      .map((channel): JointDifference => ({ type: 'joint', bone, channel, before: before[channel], after: after[channel] }));
  });
};

/**
 * What is different in `b`, as data: the fields in the order of the format, then the turn of the whole figure, then the
 * joints from the pelvis outward. Nothing is listed that `contentHash` does not count, such as the history of a pose.
 *
 * Positions are compared as they are solved, so it does not matter whether a bone is given in `joints` or in `aim`. A joint
 * is compared against its parent bone: with a thigh that moved, the knee is listed only if it bends another way too. A
 * foot with a direction of its own in `aim` stays where it points while the shin moves, so there the ankle does bend.
 */
export const diffPoses = (a: PoseSpec, b: PoseSpec): PoseDifference[] =>
  [...fieldDifferences(a, b), ...turnDifferences(a, b), ...jointDifferences(a, b)];
