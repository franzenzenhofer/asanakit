import { completePose, contentHash, isPin, pinPoses, resolveSheet, type PoseLibrary, type PoseSpecInput, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { expect } from 'vitest';
import { carryingSheets } from './documents.js';
import { law } from './law.js';

/** A library that has every pose this sheet carries. */
const libraryOf = ({ poses = [] }: SheetSpecInput): PoseLibrary => {
  const whole = new Map(poses.map((pose) => [pose.id, completePose(pose as PoseSpecInput)]));
  return { poses: whole, posesAsWritten: whole };
};

law('a sheet whose poses are pinned and put in again is the same sheet, with one hash all the way', carryingSheets, async (sheet) => {
  const library = libraryOf(sheet);
  const pinned = await pinPoses(sheet, library.poses);
  expect(pinned.poses?.every(isPin)).toBe(true);
  expect(await contentHash(pinned)).toBe(await contentHash(sheet));
  expect((await resolveSheet(pinned, library)).sheet).toEqual(sheet);
});
