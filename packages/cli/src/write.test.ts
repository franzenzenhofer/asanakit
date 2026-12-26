import { mkdtemp, rm, symlink } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { files } from '@franzenzenhofer/asanakit-library';
import { expect, onTestFinished, test } from 'vitest';
import { findFontFiles, readFontFile } from './fonts.js';
import { inputs } from './inputs.js';
import { bundledLibrary } from './load.js';
import { refuseInputs } from './write.js';

const { resolve } = createRequire(import.meta.url);

/** Only the refusal is asked for here and nothing is written: the link leads to a file of asanakit itself. */
test('the files of asanakit that a picture is made of are inputs like those of the user', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'write-'));
  onTestFinished(() => rm(folder, { recursive: true }));
  const link = join(folder, 'a.png');
  await symlink(resolve('@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Regular.ttf'), link);
  findFontFiles();
  await refuseInputs([join(folder, 'b.png')]);
  await expect(refuseInputs([link])).rejects.toThrow(`--out: ${link} is the file `);
});

test('the bundled poses and a font for a PDF are known once they were read', async () => {
  bundledLibrary();
  await readFontFile('SourceSans3-It.ttf');
  const read = inputs();
  for (const { path } of files) expect(read).toContain(resolve(`@franzenzenhofer/asanakit-library/poses/${path}`));
  expect(read).toContain(resolve('@franzenzenhofer/asanakit-engine/fonts/SourceSans3-It.ttf'));
});
