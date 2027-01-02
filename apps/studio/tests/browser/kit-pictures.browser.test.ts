/**
 * The building blocks without a figure look as they do in `tests/pictures`, to the last pixel. Letters are drawn in another way on a Mac, so this
 * runs on Linux alone, and the pictures are of the Fedora that runs the suite: Ubuntu gives letters coloured edges. After a change on purpose:
 * `npm run kit:update` there, and look at the pictures before they are committed.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { LAPTOP, openForEachTest, page, PHONE } from './builder-tab.js';
import { blocksOn, openKit } from './pictures/kit.js';
import { pictureAtRest, STILL } from './pictures/still.js';

const PICTURES = new URL('../pictures/', import.meta.url);

/** All of them together. They are in git, and every change of a block adds one. */
const MOST_KB = 300;

/** How many pixels are different. Another size is a difference of all of them. */
const differenceOf = (stored: Buffer, now: Buffer): number => {
  const [one, other] = [PNG.sync.read(stored), PNG.sync.read(now)];
  if (one.width !== other.width || one.height !== other.height) return Math.max(one.data.length, other.data.length) / 4;
  return pixelmatch(one.data, other.data, undefined, one.width, one.height, { threshold: 0, includeAA: true });
};

/** The picture of every block without a figure, by the name of its file. */
const takeBlocks = async (): Promise<ReadonlyMap<string, Buffer>> => {
  const taken = new Map<string, Buffer>();
  for (const [device, size] of Object.entries({ phone: PHONE, laptop: LAPTOP })) {
    await page.setViewportSize(size);
    await openKit(page);
    for (const { name, place, hasFigure } of await blocksOn(page)) {
      if (!hasFigure) taken.set(`${name.toLowerCase().replaceAll(/\W+/g, '-')}-${device}.png`, await pictureAtRest(place));
    }
  }
  return taken;
};

describe.runIf(process.platform === 'linux')('the building blocks', () => {
  openForEachTest(STILL);

  it('look as they do in their stored pictures', async () => {
    const taken = await takeBlocks();
    if (process.env['WRITE_PICTURES'] !== undefined) {
      await mkdir(PICTURES, { recursive: true });
      for (const [file, picture] of taken) await writeFile(new URL(file, PICTURES), picture);
    }
    expect((await readdir(fileURLToPath(PICTURES))).sort()).toEqual([...taken.keys()].sort());
    expect([...taken.values()].reduce((sum, { length }) => sum + length, 0) / 1024, 'KB of pictures').toBeLessThan(MOST_KB);
    const different: Record<string, number> = {};
    for (const [file, picture] of taken) {
      const count = differenceOf(await readFile(new URL(file, PICTURES)), picture);
      if (count > 0) different[file] = count;
    }
    expect(different, 'pixels that are different').toEqual({});
  }, 60_000);
});
