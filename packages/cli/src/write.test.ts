import { mkdir, mkdtemp, readdir, rm, symlink } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { files } from '@franzenzenhofer/asanakit-library';
import { expect, onTestFinished, test } from 'vitest';
import { findFontFiles, readFontFile } from './fonts.js';
import { inputs } from './inputs.js';
import { bundledLibrary } from './load.js';
import { refuseInputs, writeOutputs } from './write.js';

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

/** The first page is a link to `target.svg`, which is not there yet. The second one leads to the same place by another way. */
test.each(['alias/target.svg', './target.svg', 'sub/up/../target.svg'])('two pages that are one new file through links are refused, and nothing is written: %s', async (target) => {
  const folder = await mkdtemp(join(tmpdir(), 'write-'));
  onTestFinished(() => rm(folder, { recursive: true }));
  await mkdir(join(folder, 'sub'));
  await symlink('.', join(folder, 'alias'));
  await symlink('../sub', join(folder, 'sub/up'));
  await symlink('target.svg', join(folder, 'page-1.svg'));
  await symlink(target, join(folder, 'page-2.svg'));
  const before = await readdir(folder);
  const pages = ['page-1.svg', 'page-2.svg'].map((name) => ({ path: join(folder, name), body: name }));
  await expect(writeOutputs(pages)).rejects.toThrow('are one file through a link');
  expect(await readdir(folder)).toEqual(before);
});
