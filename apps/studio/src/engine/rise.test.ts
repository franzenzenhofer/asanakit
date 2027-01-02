import { expect, it } from 'vitest';
import { libraryPose } from './library.js';
import type { StyledView } from './render.js';
import { inLines, riseOf } from './rise.js';

const view = (id: string): StyledView => {
  const pose = libraryPose(id);
  if (pose === undefined) throw new Error(id);
  return { ...pose, style: 'stick', ground: 'page' };
};

it.each([['balasana', 1], ['sukhasana', 3], ['tadasana', 4], ['anjaneyasana', 4]] as const)('%s needs %i quarters of its place', (id, rise) => {
  expect(riseOf(view(id))).toBe(rise);
});

it('the figures of one line get the room of the highest, and the last line can be short', () => {
  expect(inLines([1, 4, 2, 1, 3], 2)).toEqual([4, 4, 2, 2, 3]);
  expect(inLines([1, 4, 2], 1)).toEqual([1, 4, 2]);
});
