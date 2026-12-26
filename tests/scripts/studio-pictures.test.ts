import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { PREVIEW, PUBLIC_FOLDER, studioMarks } from '../../scripts/studio-pictures.js';

const marks = studioMarks();

it.each(Object.keys(marks))('%s is what the design asks for: run `npm run studio:pictures` after a change of the tokens', async (name) => {
  const drawn = marks[name] ?? '';
  expect((await readFile(join(PUBLIC_FOLDER, name))).equals(Buffer.from(drawn as Uint8Array))).toBe(true);
});

it('the picture for a message with the link has the size that the page says', async () => {
  const picture = await readFile(join(PUBLIC_FOLDER, 'link-preview.png'));
  const [width, height] = [picture.readUInt32BE(16), picture.readUInt32BE(20)];
  expect({ width, height }).toEqual(PREVIEW);
  const page = await readFile(join(PUBLIC_FOLDER, '../src/index.html'), 'utf8');
  expect(page).toContain(`property="og:image:width" content="${width}"`);
  expect(page).toContain(`property="og:image:height" content="${height}"`);
});
