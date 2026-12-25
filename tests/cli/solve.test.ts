import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { skeletonFor } from '../../src/cli/solve.js';
import { parsePose, type PoseSpec } from '../../src/model/index.js';
import { settlePose } from '../../src/physics/index.js';
import { solvePose } from '../../src/solve.js';

const FILE = new URL('../../poses/yoga/ashtanga/adho-mukha-svanasana.pose.yaml', import.meta.url);

const readPose = async (extra = ''): Promise<PoseSpec> => parsePose(`${await readFile(FILE, 'utf8')}\n${extra}`);

test('without --settle a normal pose keeps its kinematic skeleton', async () => {
  const pose = await readPose();
  expect(await skeletonFor(pose, {})).toEqual(solvePose(pose));
});

test('--settle settles any pose', async () => {
  const pose = await readPose();
  const settled = await skeletonFor(pose, { settle: true });
  expect(settled).toEqual(await settlePose(pose));
  expect(settled).not.toEqual(solvePose(pose));
});

test('a pose that says "physics: settle" is settled without the flag', async () => {
  const pose = await readPose('physics: settle');
  expect(await skeletonFor(pose, {})).toEqual(await settlePose(pose));
});
