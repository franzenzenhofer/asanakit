/** What the check of a body finds, in the words of a teacher. No other place of the Studio makes these sentences. */
import {
  isHinge, jointName, ROM,
  type AngleData, type BoneId, type Channel, type Issue, type LandmarkId,
} from '@franzenzenhofer/asanakit-engine';
import { isAboutClaim, type ClaimIssue } from './claims.js';

/** What the check finds of a body. Nobody hears of the claims that an asana makes of itself. */
export type BodyIssue = Exclude<Issue, ClaimIssue>;

export const isAboutBody = (issue: Issue): issue is BodyIssue => !isAboutClaim(issue);

type BodyCode = BodyIssue['code'];
type IssueOf<Code extends BodyCode> = Extract<BodyIssue, { readonly code: Code }>;

const MIDDLE: Partial<Record<LandmarkId, string>> = {
  hipCenter: 'hips', waist: 'waist', chest: 'chest', neckBase: 'base of the neck', headCenter: 'head', headTop: 'top of the head',
};

/** The points that a body has twice. */
const PAIRED: Readonly<Record<string, string>> = {
  shoulder: 'shoulder', elbow: 'elbow', wrist: 'wrist', handTip: 'hand', hipJoint: 'hip', knee: 'knee', ankle: 'ankle', toe: 'foot',
};

const sideOf = (landmark: LandmarkId): string => (landmark.endsWith('L') ? 'left' : 'right');

const pairedName = (landmark: LandmarkId): string => PAIRED[landmark.slice(0, -1)] ?? '';

/** "left hand". A hand and its fingertips are one here, and so are a foot and its toes. */
const pointName = (landmark: LandmarkId): string => MIDDLE[landmark] ?? `${sideOf(landmark)} ${pairedName(landmark)}`;

/** What the ends of the limbs are called when the rest of the hand or the foot is on the floor. */
const TIPS: Readonly<Record<string, string>> = { handTip: 'fingertips of the', toe: 'toes of the' };

/** Of a whole hand or foot, or of any other one part. */
export const offFloorWords = (part: string): string => `The ${part} does not reach the floor.`;

const contactWords = (landmark: LandmarkId): string => {
  const tip = TIPS[landmark.slice(0, -1)];
  if (tip !== undefined) return `The ${tip} ${pointName(landmark)} do not reach the floor.`;
  return landmark === 'hipCenter' ? 'The hips do not reach the floor.' : offFloorWords(pointName(landmark));
};

/** Joints that a limb turns about in every direction. What it does there has no one name that is always true. */
const EVERY_WAY = /^(clavicle|upperArm|hip|thigh)/;

const verbFor = (bone: BoneId, channel: Channel, measured: number): string => {
  if (channel === 'twist') return 'turns';
  if (EVERY_WAY.test(bone)) return 'moves';
  if (bone === 'pelvis') return 'tilts';
  // Sideways a foot points its toes out or in.
  if (bone.startsWith('foot') && channel === 'abduct') return 'turns';
  return isHinge(bone) && measured < 0 ? 'straightens' : 'bends';
};

/** "an elbow" for the right elbow. */
const anyOne = (name: string): string => {
  const joint = name.replace(/^(left|right) /, '');
  return `${/^[aeiou]/.test(joint) ? 'an' : 'a'} ${joint}`;
};

/** A knee that is bent more can turn as far as this one, so the bend belongs to what is wrong. */
const bendWords = (bone: BoneId, channel: Channel, measured: number): string => {
  const range = ROM[bone][channel];
  return range?.straight !== undefined && measured >= range.min && measured <= range.max ? ' while it is this straight' : '';
};

/** A range ends where a trained body ends. The engine calls it an error where no body gets, and a warning where a few may. */
const rangeWords = ({ bone, channel, measured, severity }: AngleData & Pick<Issue, 'severity'>): string => {
  const name = jointName(bone, channel);
  return `The ${name} ${verbFor(bone, channel, measured)} further than ${severity === 'error' ? `${anyOne(name)} can` : 'most can'}${bendWords(bone, channel, measured)}.`;
};

/** In a shoulderstand the weight of the body bends a neck further than it goes by itself, and the engine warns there too. */
const neckBendWords = (issue: IssueOf<'cervical-bend'>): string =>
  (issue.severity === 'error' ? rangeWords(issue) : 'The neck bends further than most can without weight on it.');

const WORDS: { readonly [Code in BodyCode]: (issue: IssueOf<Code>) => string } = {
  'joint-range': rangeWords,
  // Only a knee and an elbow lack a movement, and it is this one.
  'joint-cannot': ({ bone, channel }) => `The ${jointName(bone, channel)} bends sideways, and ${anyOne(jointName(bone, channel))} cannot do that.`,
  // As in Lotus. What the hip does not give, the knee has to, and that is where a leg gets hurt.
  'leg-turned-out': ({ side }) => `The ${side} leg is folded and turned out further than most can. Never force the knee.`,
  'cervical-rotation': rangeWords,
  'cervical-bend': neckBendWords,
  'below-ground': () => 'A part of the body is below the floor.',
  'no-ground-contact': () => 'The body floats above the floor.',
  'contact-off-ground': ({ landmark }) => contactWords(landmark),
  'side-missing': () => 'Left and right are not alike in this asana, and it does not say which side this is.',
  'side-needless': ({ shows }) => `Left and right are alike in this asana, but it says that this is the ${shows} side.`,
};

export const issueWords = (issue: BodyIssue): string => (WORDS[issue.code] as (given: BodyIssue) => string)(issue);
