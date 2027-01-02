import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { MARK_BOX, MARK_FILE, markPath, markSource } from '../../scripts/studio-mark.js';

it('the mark in the Studio is what the pen of the engine draws: run `npm run studio:pictures`', async () => {
  expect(await readFile(MARK_FILE, 'utf8')).toBe(markSource());
});

it('is five strokes that stay in their square', () => {
  const path = markPath();
  expect(path.match(/M/g)).toHaveLength(5);
  const numbers = [...path.matchAll(/-?[\d.]+/g)].map(([number]) => Number(number));
  expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...numbers)).toBeLessThanOrEqual(MARK_BOX);
});
