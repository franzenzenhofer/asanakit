import { expect, test } from 'vitest';
import { bundledLibrary } from '../../src/cli/load.js';
import { skeletonFor } from '../../src/cli/solve.js';
import { parsePose, type PoseSpec, solvePose } from '@franzenzenhofer/asanakit-engine';
import { settlePose } from '@franzenzenhofer/asanakit-physics';

const readPose = (extra = ''): PoseSpec => {
  const entry = bundledLibrary().poseEntries.get('adho-mukha-svanasana');
  if (entry === undefined) throw new Error('the bundled library lost its adho-mukha-svanasana');
  return parsePose(`${entry.file.text}\n${extra}`);
};

test('without --settle a normal pose keeps its kinematic skeleton', async () => {
  const pose = readPose();
  expect(await skeletonFor(pose, {})).toEqual(solvePose(pose));
});

test('--settle settles any pose', async () => {
  const pose = readPose();
  const settled = await skeletonFor(pose, { settle: true });
  expect(settled).toEqual(await settlePose(pose));
  expect(settled).not.toEqual(solvePose(pose));
});

test('a pose that says "physics: settle" is settled without the flag', async () => {
  const pose = readPose('physics: settle');
  expect(await skeletonFor(pose, {})).toEqual(await settlePose(pose));
});
