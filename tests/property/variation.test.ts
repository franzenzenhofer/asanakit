import {
  applyVariation, completePose, diffPoses, extractVariation, parseAnyPose, samePose, serializePose, solvePose,
} from '@franzenzenhofer/asanakit-engine';
import * as fc from 'fast-check';
import { expect } from 'vitest';
import { poses, variations, wholePoses } from './documents.js';
import { law } from './law.js';
import { poseRespelled } from './respell.js';

law('a variation that changes nothing is its base, and has its figure to the last digit', wholePoses, (base) => {
  const { asanakit, kind, id, name } = base;
  const whole = completePose(applyVariation(base, { asanakit, kind, id, name, extends: { id } }));
  expect(samePose(whole, base)).toBe(true);
  expect(solvePose(whole)).toEqual(solvePose(base));
});

law('any variation of any pose is a pose, also after writing and reading', fc.tuple(poses, variations), ([base, changes]) => {
  const variation = { ...changes, extends: { ...changes.extends, id: base.id } };
  const whole = applyVariation(base, variation);
  expect(completePose(whole).id).toBe(variation.id);
  const read = parseAnyPose(serializePose(variation));
  expect(applyVariation(base, read as typeof variation)).toEqual(whole);
});

law('any pose can be said as a variation of any other, with its history and the keys of other programs', fc.tuple(poses, poses), ([base, pose]) => {
  const variation = extractVariation(base, pose);
  const back = applyVariation(base, variation);
  expect(samePose(back, pose)).toBe(true);
  const { derivedFrom, updated, by, review } = completePose(pose);
  expect(completePose(back)).toMatchObject(Object.fromEntries(Object.entries({ derivedFrom, updated, by, review }).filter(([, value]) => value !== undefined)));
  expect(parseAnyPose(serializePose(variation))).toEqual(variation);
});

law('there is no difference between a pose and itself, however it is written down', fc.tuple(wholePoses, fc.nat({ max: 40 })), ([pose, turn]) => {
  expect(diffPoses(pose, pose)).toEqual([]);
  expect(diffPoses(pose, completePose(poseRespelled(pose, turn)))).toEqual([]);
});
