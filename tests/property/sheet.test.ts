import { completePose, contentHash, isPin, packSheet, resolveSheet, usedPoseIds, type PoseLibrary, type PoseSpecInput, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { expect } from 'vitest';
import { carryingSheets } from './documents.js';
import { law } from './law.js';

/** A library that has every pose this sheet carries. */
const libraryOf = ({ poses = [] }: SheetSpecInput): PoseLibrary => {
  const whole = new Map(poses.map((pose) => [pose.id, completePose(pose as PoseSpecInput)]));
  return { poses: whole, posesAsWritten: whole };
};

law('a sheet packed with pins and then with everything is the same sheet with the poses its steps name, with one hash all the way', carryingSheets, async (sheet) => {
  const library = libraryOf(sheet);
  const pinned = await packSheet(sheet, 'pins', library);
  expect(pinned.poses?.every(isPin)).toBe(true);
  expect(await contentHash(pinned)).toBe(await contentHash(sheet));
  const used = new Set(usedPoseIds(sheet));
  const wanted = { ...sheet, poses: sheet.poses?.filter(({ id }) => used.has(id)) };
  expect((await resolveSheet(pinned, library)).sheet).toEqual(wanted);
  expect(await packSheet(pinned, 'full', library)).toEqual(wanted);
});
