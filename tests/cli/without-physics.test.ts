import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';

const OURS = 'node_modules/@franzenzenhofer';

let folder: string;

/** An installation of the CLI that has every package but the one for physics. */
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'without-physics-'));
  await cp('packages/cli/src', join(folder, 'src'), { recursive: true });
  await cp('packages/cli/package.json', join(folder, 'package.json'));
  await mkdir(join(folder, OURS), { recursive: true });
  const packages = (await readdir('node_modules')).filter((name) => !name.startsWith('.') && name !== '@franzenzenhofer');
  await Promise.all(packages.map((name) => symlink(resolve('node_modules', name), join(folder, 'node_modules', name))));
  const own = (await readdir(OURS)).filter((name) => name !== 'asanakit-physics');
  await Promise.all(own.map((name) => symlink(resolve(OURS, name), join(folder, OURS, name))));
});

afterAll(() => rm(folder, { recursive: true }));

const run = (...args: string[]): { status: number | null; stderr: string } =>
  spawnSync(process.execPath, ['--conditions=asanakit-source', '--import', 'tsx', 'src/bin.ts', ...args], {
    cwd: folder,
    encoding: 'utf8',
    env: { ...process.env, TMPDIR: folder },
  });

test('a CLI without the physics package draws a pose as authored', () => {
  expect(run('render', 'balasana', '-o', 'authored.svg')).toMatchObject({ status: 0, stderr: '' });
  expect(existsSync(join(folder, 'authored.svg'))).toBe(true);
});

test('asked to settle, it names the missing package and draws nothing', () => {
  const { status, stderr } = run('render', 'balasana', '--settle', '-o', 'settled.svg');
  expect(status).toBe(1);
  expect(stderr).toBe(
    'asanakit: Settling a figure needs the package @franzenzenhofer/asanakit-physics, which is not installed. ' +
      'Install it with: npm install @franzenzenhofer/asanakit-physics\n',
  );
  expect(existsSync(join(folder, 'settled.svg'))).toBe(false);
});
