import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { findDifferences, type Difference, wasOnceEqual } from '../../scripts/picture-differences.js';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'differences-'));
  for (const side of ['before', 'after']) mkdirSync(join(folder, side));
});

afterEach(() => rmSync(folder, { recursive: true }));

/** A red picture, and in its middle another red if one is given. */
const red = (size: number, middle = 0xc4): Buffer => {
  const png = new PNG({ width: size, height: size });
  for (let at = 0; at < png.data.length; at += 4) png.data.set([0xc4, 0x26, 0x1a, 0xff], at);
  png.data[(Math.floor(size / 2) * size + Math.floor(size / 2)) * 4] = middle;
  return PNG.sync.write(png);
};

const put = (side: 'before' | 'after', name: string, picture: Buffer): void => writeFileSync(join(folder, side, `${name}.png`), picture);

const find = (known: readonly string[] = []): Difference[] =>
  findDifferences({ before: join(folder, 'before'), after: join(folder, 'after'), into: join(folder, 'different'), known });

it('finds nothing in equal pictures, and writes nothing', () => {
  put('before', 'sheet', red(9));
  put('after', 'sheet', red(9));
  expect(find()).toEqual([]);
  expect(readdirSync(folder)).toEqual(['after', 'before']);
});

it('finds one step of one colour of one pixel', () => {
  put('before', 'sheet', red(9));
  put('after', 'sheet', red(9, 0xc5));
  expect(find()).toEqual([{ name: 'sheet', what: '1 of 81 pixels' }]);
  expect(readdirSync(join(folder, 'different'))).toEqual(['sheet, 1 before.png', 'sheet, 2 after.png', 'sheet, 3 marked.png']);
});

it('calls a picture equal when one of its takes is, and only to the last pixel', () => {
  const [before, after] = [join(folder, 'before'), join(folder, 'after')];
  put('before', 'sheet', red(9));
  put('after', 'sheet', red(9, 0xc5));
  expect(wasOnceEqual([before], [after], 'sheet')).toBe(false);
  const again = join(folder, 'again');
  mkdirSync(again);
  writeFileSync(join(again, 'sheet.png'), red(9));
  expect(wasOnceEqual([before], [after, again], 'sheet')).toBe(true);
  expect(wasOnceEqual([before], [after, again], 'gone')).toBe(false);
});

it('finds another size, and a state that only one of them has', () => {
  put('before', 'sheet', red(9));
  put('after', 'sheet', red(8));
  put('before', 'gone', red(9));
  put('after', 'new', red(9));
  expect(find()).toEqual([
    { name: 'gone', what: 'only before' }, { name: 'new', what: 'only after' }, { name: 'sheet', what: '9 x 9 px before, 8 x 8 px after' },
  ]);
});

it('lets a state be in one commit alone when it is given by name, and not one that both have', () => {
  put('before', 'sheet', red(9));
  put('after', 'sheet', red(9, 0xc5));
  put('after', 'new', red(9));
  expect(find(['new'])).toEqual([{ name: 'sheet', what: '1 of 81 pixels' }]);
  expect(() => find(['new', 'sheet'])).toThrow('"sheet" is in both');
  expect(() => find(['nwe'])).toThrow('"nwe" is in none');
});
