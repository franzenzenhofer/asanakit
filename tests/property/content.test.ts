import { completePose, completeSheet, contentHash, mirrorPose } from '@franzenzenhofer/asanakit-engine';
import * as fc from 'fast-check';
import { expect } from 'vitest';
import { carryingSheets, poses } from './documents.js';
import { law } from './law.js';
import { poseRespelled, respelled } from './respell.js';

const turns = fc.nat({ max: 40 });

law('the hash of a pose does not hang on how it was written down', fc.tuple(poses, turns), async ([pose, turn]) => {
  expect(await contentHash(poseRespelled(pose, turn))).toBe(await contentHash(pose));
});

law('the hash of a sheet does not hang on how it was written down', fc.tuple(carryingSheets, turns), async ([sheet, turn]) => {
  expect(await contentHash(respelled(completeSheet(sheet), turn))).toBe(await contentHash(sheet));
});

law('a pose mirrored twice is the pose, and mirrored once it is a pose too', poses, (pose) => {
  const mirrored = mirrorPose(pose);
  expect(completePose(mirrorPose(completePose(mirrored)))).toEqual(completePose(pose));
});
