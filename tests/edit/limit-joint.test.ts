import { expect, it } from 'vitest';
import {
  boneModeOf, BONE_IDS, channelsOf, limitJoint, reduce, ROM,
  type BoneId, type Channel, type Issue, type PoseSpec, type PoseSpecInput, type Range,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { expectHonest, issuesOf } from './planted-faults.js';

/** Every third bundled pose. Lint takes its time with a joint that is out of range, and a test file must not. */
const poses = [...bundledLibrary().poses.values()].filter((_pose, i) => i % 3 === 0);

/** Neck and head are measured together, and nothing measures a pelvis that is aimed. `limit-joint.test.ts` of the engine has both. */
const BONES = BONE_IDS.filter((bone) => !['pelvis', 'neck', 'head'].includes(bone));

/** The bone 15 degrees beyond one end of one of its ranges, given the way the pose gives it. `turn` chooses which. */
const overturned = (pose: PoseSpec, bone: BoneId, turn: number): PoseSpecInput => {
  const channels = channelsOf(bone);
  const channel = channels[turn % channels.length] as Channel;
  const { min, max } = ROM[bone][channel] as Range;
  const angles = reduce(pose, { type: 'set-bone-mode', bone, mode: 'joint' });
  const beyond = reduce(angles, { type: 'set-joint', bone, channel, value: turn % 2 === 0 ? max + 15 : min - 15 });
  return reduce(beyond, { type: 'set-bone-mode', bone, mode: boneModeOf(pose, bone) });
};

/** Bakasana, which is the same on both sides, with these hands turned further than a wrist goes, given by angles. */
const bakasanaWith = (hands: readonly BoneId[]): PoseSpecInput =>
  hands.reduce<PoseSpecInput>((pose, bone) => {
    const angles = reduce(pose, { type: 'set-bone-mode', bone, mode: 'joint' });
    return reduce(angles, { type: 'set-joint', bone, channel: 'twist', value: 35 });
  }, bundledLibrary().poses.get('bakasana') as PoseSpec);

it('keeps a symmetric figure symmetric when one hand is given by angles and the other by a direction', () => {
  const planted = reduce(bakasanaWith(['handL', 'handR']), { type: 'set-bone-mode', bone: 'handL', mode: 'aim' });
  const issues = issuesOf(planted);
  expect(issues.some((issue) => issue.code === 'side-missing')).toBe(false);
  const fix = limitJoint(planted, 'handR');
  expect(fix.fixed).toBe(true);
  expectHonest(fix, issues, (issue) => 'bone' in issue && ['handL', 'handR'].includes(issue.bone));
});

it('finds a figure lopsided whose one hand is turned, although no joint of it is in another place', () => {
  expect(issuesOf(bakasanaWith(['handR'])).map(({ code }) => code)).toContain('side-missing');
});

const fixed: boolean[] = [];

it.each(poses.map((pose, i) => [pose.id, pose, i] as const))('an overturned joint of %s goes back, or the fix says why not', (_id, pose, i) => {
  const bone = BONES[(i * 7) % BONES.length] as BoneId;
  const isAt = (issue: Issue): boolean => 'bone' in issue && issue.bone === bone;
  const planted = overturned(pose, bone, i);
  const issues = issuesOf(planted);
  if (!issues.some(isAt)) return;
  const fix = limitJoint(planted, bone);
  expectHonest(fix, issues, isAt);
  fixed.push(fix.fixed);
  if (fix.fixed && boneModeOf(planted, bone) === 'aim') expect(boneModeOf(fix.pose, bone)).toBe('aim');
});

// The poses change from ticket to ticket, so this holds a share and not a list.
it('repairs nine of ten', () => {
  expect(fixed.length).toBeGreaterThan(25);
  expect(fixed.filter(Boolean).length / fixed.length).toBeGreaterThan(0.9);
});
