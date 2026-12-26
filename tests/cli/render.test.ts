/** The command line as somebody starts it. What needs no process of its own is tested in packages/cli/src. */
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { asanakit } from './command-line.js';

/** Where the command writes. */
let out: string;

beforeEach(async () => {
  out = await mkdtemp(join(tmpdir(), 'cli-render-'));
});

afterEach(() => rm(out, { recursive: true }));

test('render prints the path of the file it wrote', async () => {
  const file = join(out, 'boat.svg');
  expect(asanakit('render', 'navasana', '-o', file)).toMatchObject({ status: 0, stdout: `${file}\n`, stderr: '' });
  expect(await readFile(file, 'utf8')).toMatch(/^<svg /);
});

test('render to a page starts the 3D viewer where --camera says', async () => {
  const file = join(out, 'boat.html');
  expect(asanakit('render', 'navasana', '-o', file, '--camera', 'back')).toMatchObject({ status: 0, stderr: '' });
  expect(await readFile(file, 'utf8')).toContain('"camera":{"azimuth":180,"elevation":0,"roll":0}');
});

test('an unknown extension ends with an error and writes nothing', async () => {
  const file = join(out, 'boat.gif');
  expect(asanakit('render', 'navasana', '-o', file)).toMatchObject({
    status: 1,
    stdout: '',
    stderr: `asanakit: --out ${file}: "gif" is not a format of this command. Allowed: svg, png, pdf, html\n`,
  });
  expect(await readdir(out)).toEqual([]);
});

test('an option without effect ends with an error that names it', async () => {
  const { status, stderr } = asanakit('render', 'navasana', '-o', join(out, 'boat.html'), '--gaze');
  expect(status).toBe(1);
  expect(stderr).toContain('asanakit: --gaze: no effect on a page with the 3D viewer as html.');
  expect(await readdir(out)).toEqual([]);
});

test('an option given twice ends with an error, whichever command has it', async () => {
  const twice = asanakit('gltf', 'navasana', '-o', join(out, 'a.glb'), '-o', join(out, 'b.glb'));
  expect(twice).toMatchObject({ status: 1, stderr: 'asanakit: --out: given twice, and only one can count. Leave one out.\n' });
  expect(await readdir(out)).toEqual([]);
});
