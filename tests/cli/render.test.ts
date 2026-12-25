/** The command line as somebody starts it. What needs no process of its own is tested in packages/cli/src. */
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

let folder: string;
/** Where the command writes. tsx keeps its cache beside it. */
let out: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cli-render-'));
  out = join(folder, 'out');
  await mkdir(out);
});

afterEach(() => rm(folder, { recursive: true }));

const run = (...args: string[]): { status: number | null; stdout: string; stderr: string } =>
  spawnSync(process.execPath, ['--conditions=asanakit-source', '--import', 'tsx', 'packages/cli/src/bin.ts', ...args], {
    encoding: 'utf8',
    env: { ...process.env, TMPDIR: folder },
  });

test('render prints the path of the file it wrote', async () => {
  const file = join(out, 'boat.svg');
  expect(run('render', 'navasana', '-o', file)).toMatchObject({ status: 0, stdout: `${file}\n`, stderr: '' });
  expect(await readFile(file, 'utf8')).toMatch(/^<svg /);
});

test('render to a page starts the 3D viewer where --camera says', async () => {
  const file = join(out, 'boat.html');
  expect(run('render', 'navasana', '-o', file, '--camera', 'back')).toMatchObject({ status: 0, stderr: '' });
  expect(await readFile(file, 'utf8')).toContain('"camera":{"azimuth":180,"elevation":0,"roll":0}');
});

test('an unknown extension ends with an error and writes nothing', async () => {
  const file = join(out, 'boat.pdf');
  expect(run('render', 'navasana', '-o', file)).toMatchObject({
    status: 1,
    stdout: '',
    stderr: `asanakit: --out ${file}: "pdf" is not a format of this command. Allowed: svg, png, html\n`,
  });
  expect(await readdir(out)).toEqual([]);
});

test('an option without effect ends with an error that names it', async () => {
  const { status, stderr } = run('sheet', '--spec', 'week.sheet.yaml', '-o', join(out, 'week.html'), '--style', 'ink');
  expect(status).toBe(1);
  expect(stderr).toContain('asanakit: --style: no effect on the pages of a sheet file as html.');
  expect(await readdir(out)).toEqual([]);
});
