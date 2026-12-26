import { expect, it } from 'vitest';
import { strokeGroups } from './strokes.js';

it.each([[1, [1]], [5, [5]], [7, [5, 2]], [10, [5, 5]], [11, []], [25, []]])('%i breaths are the groups %j', (count, groups) => {
  expect(strokeGroups(count)).toEqual(groups);
});
