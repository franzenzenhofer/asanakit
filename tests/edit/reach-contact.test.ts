import { expect, it } from 'vitest';
import {
  dragLandmark, reachContact, solvePose, type DragLandmark, type Issue, type LandmarkId, type PoseSpec, type PoseSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { expectHonest, issuesOf } from './planted-faults.js';

/** Every third bundled pose. Lint takes its time with a joint that is out of range, and a test file must not. */
const poses = [...bundledLibrary().poses.values()].filter((_pose, i) => i % 3 === 0);

const isOff = (landmark: LandmarkId) => (issue: Issue): boolean => issue.code === 'contact-off-ground' && issue.landmark === landmark;

interface Planted {
  readonly pose: PoseSpecInput;
  readonly landmark: LandmarkId;
  readonly issues: readonly Issue[];
}

/** The first hand or foot on the floor that a pull lifts by a tenth of the height. One that alone carries the figure stays down. */
const lifted = (pose: PoseSpec): Planted | null => {
  const { landmarks } = solvePose(pose);
  for (const landmark of pose.contact.filter((id) => /^(wrist|handTip|ankle|toe)/.test(id))) {
    const [x, y, z] = landmarks[landmark];
    const next = dragLandmark(pose, landmark as DragLandmark, [x, y + 0.1, z], { maxTurn: 180 });
    const issues = issuesOf(next);
    if (issues.some(isOff(landmark))) return { pose: next, landmark, issues };
  }
  return null;
};

const fixed: boolean[] = [];

it.each(poses.map((pose) => [pose.id, pose] as const))('a lifted hand or foot of %s goes down again, or the fix says why not', (_id, pose) => {
  const planted = lifted(pose);
  if (planted === null) return;
  const fix = reachContact(planted.pose, planted.landmark);
  expectHonest(fix, planted.issues, isOff(planted.landmark));
  fixed.push(fix.fixed);
});

// The poses change from ticket to ticket, so this holds a share and not a list.
it('repairs nine of ten', () => {
  expect(fixed.length).toBeGreaterThan(15);
  expect(fixed.filter(Boolean).length / fixed.length).toBeGreaterThan(0.9);
});

it('puts the hand of the downward dog down with a straight elbow, as the pose claims', () => {
  const dog = bundledLibrary().poses.get('adho-mukha-svanasana') as PoseSpec;
  const arm = { upperArmL: { azimuth: 0, elevation: -15 }, forearmL: { azimuth: 0, elevation: -15 } };
  const joints = Object.fromEntries(Object.entries(dog.figure.joints).filter(([bone]) => !(bone in arm)));
  const lifted = { ...dog, shows: 'left' as const, figure: { ...dog.figure, joints, aim: { ...dog.figure.aim, ...arm } } };
  expect(issuesOf(lifted).map(({ code }) => code)).toContain('contact-off-ground');
  expect(reachContact(lifted, 'handTipL')).toMatchObject({ fixed: true });
});
