import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { indexModule } from '../scripts/build-index.js';
import { files } from './index.js';
import { POSES_FOLDER, readFiles } from './read-files.js';

let folder: string;

const write = async (path: string, text: string): Promise<void> => {
  await mkdir(dirname(join(folder, path)), { recursive: true });
  await writeFile(join(folder, path), text);
};

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'poses-'));
});

afterEach(() => rm(folder, { recursive: true }));

test('files are sorted by the code units of their path, which no language setting changes', async () => {
  const sorted = ['C.pose.yaml', 'a-b.pose.yaml', 'a/z.pose.yaml', 'b.pose.yaml'];
  for (const path of sorted.toReversed()) await write(path, `text of ${path}`);
  expect(readFiles(folder)).toEqual(sorted.map((path) => ({ path, text: `text of ${path}` })));
});

test('a file with a wrong name is listed, so that the engine can report it', async () => {
  await write('tree.yaml', 'id: tree');
  expect(readFiles(folder).map(({ path }) => path)).toEqual(['tree.yaml']);
});

test('the list of the poses that are not repaired yet is no file of the library', async () => {
  await write('known-wrong.json', '[]');
  await write('a/known-wrong.json', '[]');
  expect(readFiles(folder).map(({ path }) => path)).toEqual(['a/known-wrong.json']);
});

test('hidden files, which the system puts into folders, are passed over', async () => {
  await write('.DS_Store', '');
  await write('a/.DS_Store', '');
  await write('a/tree.pose.yaml', '');
  expect(readFiles(folder).map(({ path }) => path)).toEqual(['a/tree.pose.yaml']);
});

test('the index holds the text of the files as they are on disk now', async () => {
  expect(files.length).toBeGreaterThan(0);
  for (const { path, text } of files) expect(text, path).toBe(await readFile(join(POSES_FOLDER, path), 'utf8'));
});

test('the generated module exports the same files', async () => {
  await write('index.mjs', indexModule(files));
  const built = (await import(join(folder, 'index.mjs'))) as { files: unknown };
  expect(built.files).toEqual(files);
});
