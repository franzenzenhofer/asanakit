import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cli-list-'));
});

afterEach(() => rm(folder, { recursive: true }));

test('list --json gives every name of a pose', () => {
  const command = ['--conditions=asanakit-source', '--import', 'tsx', 'packages/cli/src/bin.ts', 'list', '--json'];
  // tsx keeps its cache in the temp folder, so it gets one that goes away afterwards.
  const { status, stdout } = spawnSync(process.execPath, command, { encoding: 'utf8', env: { ...process.env, TMPDIR: folder } });
  expect(status).toBe(0);
  const { poses } = JSON.parse(stdout) as { poses: readonly { readonly id: string }[] };
  expect(poses.find(({ id }) => id === 'utkatasana')).toMatchObject({
    name: 'Chair Pose', sanskrit: 'Utkaṭāsana', translation: 'Fierce Pose', aliases: [],
  });
  expect(poses.find(({ id }) => id === 'hanumanasana')).toMatchObject({ name: 'Splits', aliases: ['Monkey Pose', 'Front Splits'] });
});
