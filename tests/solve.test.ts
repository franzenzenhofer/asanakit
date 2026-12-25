import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { DEFAULT_RIG } from '../packages/engine/src/core/rig.js';
import { solveSkeleton } from '../packages/engine/src/core/skeleton.js';
import { parsePose, resolveFigure, type PoseSpec } from '../packages/engine/src/model/index.js';
import { renderSvg } from '../packages/engine/src/render/scene.js';
import { solvePose } from '../packages/engine/src/solve.js';

const FILE = new URL('../poses/yoga/ashtanga/adho-mukha-svanasana.pose.yaml', import.meta.url);

const readPose = async (extra = ''): Promise<PoseSpec> => parsePose(`${await readFile(FILE, 'utf8')}\n${extra}`);

test('solvePose returns the kinematic skeleton at once, not a promise', async () => {
  const pose = await readPose();
  expect(solvePose(pose)).toEqual(solveSkeleton(resolveFigure(pose.figure), DEFAULT_RIG));
});

test('the engine solves and draws a pose that asks for settling like any other', async () => {
  const plain = await readPose();
  const settling = await readPose('physics: settle');
  expect(settling.physics).toBe('settle');
  expect(solvePose(settling)).toEqual(solvePose(plain));
  expect(renderSvg(settling)).toBe(renderSvg(plain));
});
