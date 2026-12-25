import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT } from '@franzenzenhofer/asanakit-engine';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { findFontFiles } from './fonts.js';

const ENGINE_MANIFEST = fileURLToPath(new URL('../../engine/package.json', import.meta.url));

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'fonts-'));
});

afterEach(() => rm(folder, { recursive: true }));

test('every face the engine names is a file of its package', () => {
  expect(findFontFiles().map((path) => basename(path))).toEqual(FONT.faces.map(({ file }) => file));
});

test('an engine package without its font files is an error that names the file', async () => {
  const engine = join(folder, 'node_modules/@franzenzenhofer/asanakit-engine');
  await mkdir(engine, { recursive: true });
  await copyFile(ENGINE_MANIFEST, join(engine, 'package.json'));
  expect(() => findFontFiles(join(folder, 'cli.js'))).toThrow(
    'Cannot find the font file @franzenzenhofer/asanakit-engine/fonts/SourceSans3-Regular.ttf',
  );
});
