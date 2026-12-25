/** What happens when the reader of a pipe stops early, as `head` does. */
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { COMMAND, ENVIRONMENT } from './command-line.js';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cli-pipe-'));
});

afterEach(() => rm(folder, { recursive: true }));

/** `true` reads nothing and is gone long before Node has started, so already the first line meets a closed pipe. */
const intoClosedPipe = (...args: string[]): string =>
  spawnSync('sh', ['-c', '{ "$@"; echo "status $?" >&2; } | true', 'sh', ...COMMAND, ...args], { encoding: 'utf8', env: ENVIRONMENT }).stderr;

test.each([['list'], ['vocab']])('%s ends without a word, and does not claim success', (command) => {
  expect(intoClosedPipe(command)).toBe('status 141\n');
});

test('a sheet of several pages stops, and the page it has written is whole', async () => {
  const steps = Array.from({ length: 40 }, () => '{ pose: still }').join(', ');
  const poses = '[{ id: still, name: Still }]';
  await writeFile(join(folder, 'week.sheet.yaml'), `{ asanakit: 3, kind: sheet, id: week, name: Week, sections: [{ name: A, steps: [${steps}] }], poses: ${poses} }`);
  expect(intoClosedPipe('sheet', '--spec', join(folder, 'week.sheet.yaml'), '-o', join(folder, 'week.svg'))).toBe('status 141\n');
  expect((await readdir(folder)).sort()).toEqual(['week-1.svg', 'week.sheet.yaml']);
  expect(await readFile(join(folder, 'week-1.svg'), 'utf8')).toMatch(/<\/svg>\s*$/);
});
