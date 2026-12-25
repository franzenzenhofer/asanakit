import { expect, test } from 'vitest';
import { bundledLibrary } from './load.js';
import { skeletonFor } from './solve.js';
import { parsePose, type PoseSpec, solvePose } from '@franzenzenhofer/asanakit-engine';
import { settlePose } from '@franzenzenhofer/asanakit-physics';

const downwardDog = (): PoseSpec => {
  const entry = bundledLibrary().poseEntries.get('adho-mukha-svanasana');
  if (entry === undefined) throw new Error('the bundled library lost its adho-mukha-svanasana');
  return parsePose(entry.file.text);
};

test('without --settle a pose keeps its kinematic skeleton', async () => {
  const pose = downwardDog();
  expect(await skeletonFor(pose, {})).toEqual(solvePose(pose));
});

test('--settle settles any pose', async () => {
  const pose = downwardDog();
  const settled = await skeletonFor(pose, { settle: true });
  expect(settled).toEqual(await settlePose(pose));
  expect(settled).not.toEqual(solvePose(pose));
});
