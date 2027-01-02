import { expect, it } from 'vitest';
import { copyThereWords } from './words.js';

it('the question of Edit names the copy as the teacher called it', () => {
  expect(copyThereWords('Morning')).toBe("You have a copy of this series already, 'Morning'.");
});
