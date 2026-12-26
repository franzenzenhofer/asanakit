/** What is wrong with the body that the editor shows, and what one tap can do about it. */
import {
  completePose, limitJoint, reachContact, validatePose, type Issue, type LandmarkId, type PoseFix, type PoseSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { issueWords, offFloorWords } from './issue-words.js';

/** Everything of an asana that the check reads. The rest are its words, its props and its looks. */
const BODY_KEYS = ['figure', 'contact', 'expect', 'shows'] as const;

type Body = Pick<PoseSpecInput, typeof BODY_KEYS[number]>;

export interface BodyFinding {
  /** The same for as long as it is the same finding, however far it goes. */
  readonly key: string;
  readonly words: string;
}

export interface BodyFix {
  readonly label: string;
  readonly body: Body;
}

export interface BodyQuestion {
  readonly pose: PoseSpecInput;
  /** The asana that it was made from. */
  readonly base: PoseSpecInput | undefined;
  /** The key of the finding that somebody looks at. */
  readonly looksAt: string | undefined;
  /** To find out whether a fix is one takes as long as many checks. */
  readonly wantsFixes: boolean;
}

export interface BodyAnswer {
  readonly findings: readonly BodyFinding[];
  /** The place of the finding to look at: the one of the question, or the first when that one is gone. */
  readonly at: number;
  /** For that finding, when they were wanted. */
  readonly fixes?: readonly BodyFix[];
}

const bodyOf = (pose: PoseSpecInput): Body =>
  Object.fromEntries(BODY_KEYS.flatMap((key) => (pose[key] === undefined ? [] : [[key, pose[key]]])));

/** The same asana with this body. */
export const withBody = ({ figure: _figure, contact: _contact, expect: _expect, shows: _shows, ...rest }: PoseSpecInput, body: Body): PoseSpecInput =>
  ({ ...rest, ...body });

const issuesOf = (pose: PoseSpecInput): readonly Issue[] => validatePose(completePose(pose));

interface Fault extends BodyFinding {
  readonly issue: Issue;
  /** The points that are off the floor: both of a hand or a foot count as one finding. */
  readonly landmarks: readonly LandmarkId[];
}

const ENDS = { hand: ['wrist', 'handTip'], foot: ['ankle', 'toe'] } as const;

/** Of a hand or a foot, its name and its two points. Undefined for any other part of the body. */
const endOf = (landmark: LandmarkId): { readonly name: string; readonly points: readonly LandmarkId[] } | undefined => {
  const [point, side] = [landmark.slice(0, -1), landmark.slice(-1)];
  const end = (['hand', 'foot'] as const).find((name) => ENDS[name].some((one) => one === point));
  return end && { name: `${side === 'L' ? 'left' : 'right'} ${end}`, points: ENDS[end].map((one) => `${one}${side}` as LandmarkId) };
};

/** Those of these points that would not count as being on the floor. */
const inTheAir = (pose: PoseSpecInput, points: readonly LandmarkId[]): readonly LandmarkId[] =>
  issuesOf({ ...pose, contact: [...points], expect: [] }).flatMap((issue) => (issue.code === 'contact-off-ground' ? [issue.landmark] : []));

const contactFault = (pose: PoseSpecInput, issue: Extract<Issue, { readonly code: 'contact-off-ground' }>): Fault => {
  const { landmark } = issue;
  const end = endOf(landmark);
  if (end === undefined || inTheAir(pose, end.points).length < end.points.length) {
    return { key: `floor ${landmark}`, words: issueWords(issue), issue, landmarks: [landmark] };
  }
  return { key: `floor ${end.name}`, words: offFloorWords(end.name), issue, landmarks: end.points.filter((point) => pose.contact?.includes(point)) };
};

const keyOf = (issue: Issue): string => {
  if ('bone' in issue) return `${issue.code} ${issue.bone} ${issue.channel}`;
  return 'claim' in issue ? `claim ${JSON.stringify(issue.claim)}` : issue.code;
};

const faultOf = (pose: PoseSpecInput) => (issue: Issue): Fault =>
  (issue.code === 'contact-off-ground' ? contactFault(pose, issue) : { key: keyOf(issue), words: issueWords(issue), issue, landmarks: [] });

/** A joint of either side, because a mirrored asana has it on the other one. */
const jointKey = (issue: Extract<Issue, { readonly beyond: number }>): string => `${issue.code} ${issue.bone.replace(/[LR]$/, '')} ${issue.channel}`;

/** Directions are written in whole degrees, so a joint that nobody moved can differ by this much. */
const NOT_MOVED = 1;

/**
 * Some asanas of the Library go further than most bodies, and the engine warns there. Whoever made an asana of one does not
 * hear it again as long as no joint goes further than in the original.
 */
const isAsInBase = (base: PoseSpecInput | undefined): ((issue: Issue) => boolean) => {
  const far = new Map<string, number>();
  for (const issue of base === undefined ? [] : issuesOf(base)) {
    if ('beyond' in issue) far.set(jointKey(issue), Math.max(issue.beyond, far.get(jointKey(issue)) ?? 0));
  }
  return (issue) => issue.severity === 'warning' && 'beyond' in issue && issue.beyond <= (far.get(jointKey(issue)) ?? -1) + NOT_MOVED;
};

const faultsOf = (pose: PoseSpecInput, base: PoseSpecInput | undefined): readonly Fault[] => {
  const known = isAsInBase(base);
  const issues = issuesOf(pose).filter((issue) => !known(issue));
  // How high a hand is says nothing about the floor while the whole body is above it or in it.
  const isOffFloor = issues.some(({ code }) => code === 'below-ground' || code === 'no-ground-contact');
  const faults = issues.filter(({ code }) => !(isOffFloor && code === 'contact-off-ground')).map(faultOf(pose));
  const once = [...new Map(faults.map((fault) => [fault.key, fault])).values()];
  return once.toSorted((one, other) => Number(one.issue.severity === 'warning') - Number(other.issue.severity === 'warning'));
};

type Repair = (pose: PoseSpecInput) => PoseFix;

const withoutSide = ({ shows: _shows, ...pose }: PoseSpecInput): PoseSpecInput => pose;

const isAlike = (issue: Issue): boolean => issue.code === 'side-needless';

/** The repaired asana, or undefined when no repair is one. A body that becomes the same on both sides shows none of them any more. */
const repaired = (pose: PoseSpecInput, repair: Repair): PoseSpecInput | undefined => {
  const answer = repair(pose);
  if (answer.fixed) return answer.pose;
  return answer.reason === 'new-fault' && answer.raised.every(isAlike) ? repaired(withoutSide(pose), repair) : undefined;
};

/** With all these points on the floor. One that came down with the one before needs nothing. */
const reachedDown = (pose: PoseSpecInput, landmarks: readonly LandmarkId[]): PoseSpecInput | undefined => {
  const isUp = (now: PoseSpecInput, landmark: LandmarkId): boolean =>
    issuesOf(now).some((issue) => issue.code === 'contact-off-ground' && issue.landmark === landmark);
  return landmarks.reduce<PoseSpecInput | undefined>(
    (now, landmark) => (now === undefined || !isUp(now, landmark) ? now : repaired(now, (from) => reachContact(from, landmark))), pose,
  );
};

/** A figure that is not `grounded` keeps the height that was written for it. */
const putOnFloor = (pose: PoseSpecInput): PoseSpecInput => ({ ...pose, figure: { ...pose.figure, grounded: true } });

const withoutContact = (pose: PoseSpecInput, landmarks: readonly LandmarkId[]): PoseSpecInput =>
  ({ ...pose, contact: pose.contact?.filter((point) => !landmarks.includes(point)) });

type Command = readonly [label: string, pose: PoseSpecInput | undefined];

const commandsFor = (pose: PoseSpecInput, { issue, landmarks }: Fault): readonly Command[] => {
  if ('bone' in issue) return [['Limit it', repaired(pose, (from) => limitJoint(from, issue.bone))]];
  switch (issue.code) {
    case 'below-ground':
    case 'no-ground-contact':
      return [['Put it on the floor', putOnFloor(pose)]];
    case 'contact-off-ground':
      return [['Reach down', reachedDown(pose, landmarks)], ['Let it float', withoutContact(pose, landmarks)]];
    case 'expect-false':
    case 'expect-order':
      return [['Leave it so', { ...pose, expect: pose.expect?.filter((_, index) => index !== issue.index) }]];
    case 'side-missing':
      return [['Left side', { ...pose, shows: 'left' }], ['Right side', { ...pose, shows: 'right' }]];
    case 'side-needless':
      return [['Take that out', withoutSide(pose)]];
  }
};

const fixesFor = (pose: PoseSpecInput, fault: Fault): readonly BodyFix[] =>
  commandsFor(pose, fault).flatMap(([label, next]) => (next === undefined ? [] : [{ label, body: bodyOf(next) }]));

export const checkBody = ({ pose, base, looksAt, wantsFixes }: BodyQuestion): BodyAnswer => {
  const faults = faultsOf(pose, base);
  const at = Math.max(0, faults.findIndex(({ key }) => key === looksAt));
  const fault = faults[at];
  return {
    findings: faults.map(({ key, words }) => ({ key, words })), at,
    ...(wantsFixes ? { fixes: fault === undefined ? [] : fixesFor(pose, fault) } : {}),
  };
};
