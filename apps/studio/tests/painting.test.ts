import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const FILE = readFileSync(new URL('../src/screens/home/painting.webp', import.meta.url));
const MOST_BYTES = 120_000;

/** The names of the parts that a WebP consists of. */
const partsOf = (file: Buffer): string[] => {
  const parts: string[] = [];
  for (let at = 12; at < file.length;) {
    const size = file.readUInt32LE(at + 4);
    parts.push(file.toString('latin1', at, at + 4));
    at += 8 + size + (size % 2);
  }
  return parts;
};

it('the painting of the start screen is one small file with its picture and nothing about how it was made', () => {
  expect(FILE.toString('latin1', 0, 4) + FILE.toString('latin1', 8, 12)).toBe('RIFFWEBP');
  expect(partsOf(FILE)).toEqual(['VP8 ']);
  expect(FILE.length).toBeLessThanOrEqual(MOST_BYTES);
});
