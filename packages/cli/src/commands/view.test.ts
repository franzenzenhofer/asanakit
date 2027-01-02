/** Models, and what `view`, `html` and `gltf` refuse. The pages themselves: `../pages.test.ts`. */
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Command } from 'commander';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { registerExportCommands } from './export.js';
import { registerViewCommands } from './view.js';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'pages-'));
});

afterEach(() => rm(folder, { recursive: true }));

const at = (name: string): string => join(folder, name);

const run = async (...args: string[]): Promise<void> => {
  const program = new Command();
  registerViewCommands(program);
  registerExportCommands(program);
  await program.parseAsync(args, { from: 'user' });
};

test('gltf writes the kind of model that the extension names, in a folder that did not exist', async () => {
  await run('gltf', 'navasana', '-o', at('deep/a.glb'));
  await run('gltf', 'navasana', '-o', at('a.GLTF'));
  expect((await readFile(at('deep/a.glb'))).subarray(0, 4).toString()).toBe('glTF');
  expect(JSON.parse(await readFile(at('a.GLTF'), 'utf8'))).toMatchObject({ asset: { version: '2.0' } });
});

test('gltf --settle writes another figure', async () => {
  await writeFile(at('one-leg.pose.yaml'), 'asanakit: 4\nkind: pose\nid: one-leg\nname: One Leg\nfigure: { joints: { thighL: { flex: 60 } } }\n');
  await run('gltf', at('one-leg.pose.yaml'), '-o', at('authored.gltf'));
  await run('gltf', at('one-leg.pose.yaml'), '--settle', '-o', at('settled.gltf'));
  expect(await readFile(at('settled.gltf'))).not.toEqual(await readFile(at('authored.gltf')));
});

test('gltf --style writes the figure of that style', async () => {
  await run('gltf', 'navasana', '-o', at('usual.gltf'));
  await run('gltf', 'navasana', '-s', 'blueprint', '-o', at('ruled.gltf'));
  expect(await readFile(at('ruled.gltf'))).not.toEqual(await readFile(at('usual.gltf')));
});

test.each([
  { args: ['gltf', 'navasana', '-s', 'crayon'], file: 'a.glb', message: 'Unknown style "crayon"' },
  { args: ['view', 'navasana', '-s', 'crayon'], file: 'a.html', message: 'Unknown style "crayon"' },
  { args: ['html', 'navasana', '-s', 'crayon'], file: 'a.html', message: 'Unknown style "crayon"' },
  { args: ['gltf', 'navasana'], file: 'a.obj', message: '"obj" is not a format of this command. Allowed: glb, gltf' },
  { args: ['view', 'navasana'], file: 'a.svg', message: '"svg" is not a format of this command. Allowed: html' },
  { args: ['view', 'navasana', '--camera', 'bakc'], file: 'a.html', message: '--camera: "bakc" is neither a view' },
  { args: ['view', 'nowhere'], file: 'a.html', message: 'No pose file or library id "nowhere"' },
  { args: ['html', '--all'], file: 'a', message: 'the file has no extension. Allowed: html' },
  { args: ['html'], file: 'a.html', message: 'Nothing to render: pass pose ids or --all or --sheet <id>' },
  { args: ['html', 'navasana', '--all'], file: 'a.html', message: 'not from several: the poses navasana, --all' },
  { args: ['html', '--all', '--sheet', 'ashtanga-primary'], file: 'a.html', message: 'not from several: --all, --sheet' },
  { args: ['html', '--sheet', 'nope'], file: 'a.html', message: 'No sheet "nope" in the library. Known: ashtanga' },
])('$args to $file is an error, and nothing is written', async ({ args, file, message }) => {
  await expect(run(...args, '-o', at(file))).rejects.toThrow(message);
  expect(await readdir(folder)).toEqual([]);
});

test('keypoints in a format nobody knows is an error', async () => {
  await expect(run('keypoints', 'navasana', '-f', 'coco')).rejects.toThrow('Unknown keypoint format "coco"');
});

test('landmarks are a table, or JSON with every bone', async () => {
  const out = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  onTestFinished(() => out.mockRestore());
  await run('landmarks', 'navasana');
  expect(out.mock.calls.join('')).toMatch(/^kneeL /m);
  out.mockClear();
  await run('landmarks', 'navasana', '--json');
  expect(JSON.parse(out.mock.calls.join(''))).toHaveProperty('landmarks.kneeL');
});
