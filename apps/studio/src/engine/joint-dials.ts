/** The joints of an asana, with their anatomical terms and in degrees, for the tab Precise. */
import {
  BONE_IDS, boneModeOf, channelsOf, counterpart, jointName, rangeAt, readJoint, reduce, ROM,
  type AimChannel, type BoneId, type BoneMode, type Channel, type PoseSpecInput, type Range, type RootField, type Sides,
} from '@franzenzenhofer/asanakit-engine';
import { checkBody } from './body-check.js';
import { hangingOn, withFooting, withSideOf } from './drag.js';
import { degreeWords, FROM_LEVEL, tenth, TURN, wayWords, withinHalfTurn, type Dial, type Span } from './dials.js';

export type { BoneMode };

/** A joint by the bone that it moves, or the figure as one piece. */
export type BodyPart = BoneId | 'whole';

export type JointDial = Dial<Channel | AimChannel | RootField>;

const capital = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const lower = (term: string): string => `${term.charAt(0).toLowerCase()}${term.slice(1)}`;

export const PART_CHOICES: readonly { readonly value: BodyPart; readonly label: string }[] = [
  { value: 'whole', label: 'Whole figure' },
  ...BONE_IDS.map((bone) => ({ value: bone, label: capital(jointName(bone, 'flex')) })),
];

/** What the format takes for an angle. */
const ANY_ANGLE: Span = { min: -360, max: 360 };

/** "Flexion 80°", and at rest only "0°". */
const termWords = ({ positive, negative }: Pick<Range, 'positive' | 'negative'>, degrees: number): string =>
  (degrees === 0 ? '0°' : `${degrees > 0 ? positive : negative} ${degreeWords(degrees)}`);

const rangeNote = (range: Range): string => {
  const ends = `Range: ${lower(termWords(range, range.min))} to ${lower(termWords(range, range.max))}.`;
  return range.zero === undefined ? ends : `${ends} ${range.zero}`;
};

/** A slider goes by whole degrees from its least one, and the range of a knee that is a little bent ends between two of them. */
const inWholeDegrees = (range: Range): Range => ({ ...range, min: Math.ceil(range.min), max: Math.floor(range.max) });

const angleDial = (channel: Channel, range: Range, degrees: number): JointDial => ({
  key: channel, label: `${range.positive} / ${range.negative}`, amount: tenth(degrees), span: { min: range.min, max: range.max }, limits: ANY_ANGLE,
  words: termWords(range, tenth(degrees)), note: rangeNote(range),
});

const SIDEWAYS = { positive: 'Abduction', negative: 'Adduction' } as const;

/**
 * Only a knee and an elbow lack a movement, and it is this one. A bone that was given by a direction can have it all the
 * same, a little, and a file can. It must be in view then: nobody could find what the body check is about.
 */
const sidewaysDial = (degrees: number): JointDial => {
  // Most are under one degree, and "0" would say that there is none.
  const amount = Math.abs(degrees) < 1 ? Number(degrees.toPrecision(1)) : tenth(degrees);
  return {
    key: 'abduct', label: `${SIDEWAYS.positive} / ${SIDEWAYS.negative}`, amount, limits: ANY_ANGLE,
    words: termWords(SIDEWAYS, amount), note: 'This joint has no such movement. 0 takes it out.',
  };
};

const angleDials = (asana: PoseSpecInput, bone: BoneId): readonly JointDial[] => {
  const joint = readJoint(asana.figure?.joints?.[bone]);
  // The bone has each of these channels, so there is always a range. How far it goes hangs on the bend: a straight knee hardly turns.
  const dials = channelsOf(bone).map((channel) => angleDial(channel, inWholeDegrees(rangeAt(bone, channel, joint.flex) as Range), joint[channel]));
  return ROM[bone].abduct === undefined && joint.abduct !== 0 ? [...dials, sidewaysDial(joint.abduct)] : dials;
};

type Direction = NonNullable<NonNullable<NonNullable<PoseSpecInput['figure']>['aim']>[BoneId]>;

const AZIMUTH_WORDS = { positive: "to the figure's left", negative: "to the figure's right" } as const;

const straightWords = (elevation: number): string => {
  if (Math.abs(elevation) === FROM_LEVEL.max) return `straight ${elevation > 0 ? 'up' : 'down'}`;
  return wayWords(elevation, 'level', { positive: 'up', negative: 'down' });
};

/** A bone that points straight up or down goes to no side, so the format has no azimuth there. */
const azimuthDial = (azimuth: number, elevation: number): JointDial => {
  const amount = withinHalfTurn(azimuth);
  const words = Math.abs(amount) === TURN.max ? 'to the back' : wayWords(amount, 'to the front', AZIMUTH_WORDS);
  const dial = { key: 'azimuth', label: 'Azimuth', amount, span: TURN, limits: ANY_ANGLE, words } as const;
  if (Math.abs(elevation) !== FROM_LEVEL.max) return dial;
  return { ...dial, words: 'none', note: `A bone that points ${straightWords(elevation)} has no azimuth.`, isFixed: true };
};

const directionDials = ({ azimuth = 0, elevation, twist = 0 }: Direction, bone: BoneId): readonly JointDial[] => {
  // Every bone can be turned about itself, so there are always words for it.
  const terms = ROM[bone].twist as Range;
  const ways = { positive: `toward ${lower(terms.positive)}`, negative: `toward ${lower(terms.negative)}` };
  return [
    azimuthDial(azimuth, elevation),
    { key: 'elevation', label: 'Elevation', amount: tenth(elevation), span: FROM_LEVEL, limits: FROM_LEVEL, words: straightWords(tenth(elevation)) },
    { key: 'twist', label: 'Twist', amount: withinHalfTurn(twist), span: TURN, limits: ANY_ANGLE, words: wayWords(withinHalfTurn(twist), 'none', ways) },
  ];
};

const WHOLE: readonly (readonly [field: RootField, label: string, ways: { readonly positive: string; readonly negative: string }])[] = [
  ['yaw', 'Yaw', { positive: 'toward its left', negative: 'toward its right' }],
  ['pitch', 'Pitch', { positive: 'forward', negative: 'back' }],
  ['roll', 'Roll', { positive: 'with the left side up', negative: 'with the right side up' }],
];

const wholeDials = (asana: PoseSpecInput): readonly JointDial[] =>
  WHOLE.map(([key, label, ways]) => {
    const amount = withinHalfTurn(asana.figure?.root?.[key] ?? 0);
    return { key, label, amount, span: TURN, limits: ANY_ANGLE, words: wayWords(amount, 'not turned', ways) };
  });

export const jointDials = (asana: PoseSpecInput, part: BodyPart): readonly JointDial[] => {
  if (part === 'whole') return wholeDials(asana);
  const direction = asana.figure?.aim?.[part];
  return direction === undefined ? angleDials(asana, part) : directionDials(direction, part);
};

/** Undefined for the whole figure, which hangs on nothing. */
export const givenBy = (asana: PoseSpecInput, part: BodyPart): BoneMode | undefined => (part === 'whole' ? undefined : boneModeOf(asana, part));

export const hasOtherSide = (part: BodyPart): boolean => part !== 'whole' && counterpart(part) !== null;

/** What is turned: one dial of a part, on this side alone or on both. */
export interface Turning {
  readonly part: BodyPart;
  readonly key: JointDial['key'];
  readonly sides: Sides;
}

/** The figure stays as it is and says this bone in the other way. */
export const givenAs = (asana: PoseSpecInput, bone: BoneId, mode: BoneMode, sides: Sides): PoseSpecInput =>
  reduce(asana, { type: 'set-bone-mode', bone, mode }, sides);

const turnedAlone = (asana: PoseSpecInput, { part, key, sides }: Turning, value: number): PoseSpecInput => {
  if (part === 'whole') return reduce(asana, { type: 'set-root', field: key as RootField, value });
  const mode = boneModeOf(asana, part);
  // The other side may be given in the other way. Without this it would lose the angles that nobody turns now.
  const alike = givenAs(asana, part, mode, sides);
  return mode === 'aim'
    ? reduce(alike, { type: 'set-aim', bone: part, channel: key as AimChannel, value }, sides)
    : reduce(alike, { type: 'set-joint', bone: part, channel: key as Channel, value }, sides);
};

/**
 * The asana with this dial at so many degrees. An arm or a leg that leaves the floor with it is not held there any more, as after a
 * pull, and an asana that has two different sides now says which one it shows.
 */
export const turned = (asana: PoseSpecInput, turning: Turning, value: number): PoseSpecInput => {
  const next = turnedAlone(asana, turning, value);
  const { part, sides } = turning;
  const other = part !== 'whole' && sides === 'both' ? counterpart(part) : null;
  return withSideOf(withFooting(next, asana, [part, ...(other === null ? [] : [other])].flatMap(hangingOn)), part.endsWith('R') ? 'right' : 'left');
};

const findingsIn = (pose: PoseSpecInput, base: PoseSpecInput | undefined): readonly string[] =>
  checkBody({ pose, base, looksAt: undefined, wantsFixes: false }).findings.map(({ key }) => key);

/** Whether the body check says something about the asana that it did not say before. */
export const findsMore = (before: PoseSpecInput, after: PoseSpecInput, base: PoseSpecInput | undefined): boolean => {
  const known = findingsIn(before, base);
  return findingsIn(after, base).some((key) => !known.includes(key));
};
