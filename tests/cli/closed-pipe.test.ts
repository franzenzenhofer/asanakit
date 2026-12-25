/** What happens when the reader of a pipe stops early, as `head` does. */
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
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

test('sequence stops, and the file it has written is whole', async () => {
  expect(intoClosedPipe('sequence', 'surya-namaskara-a', '-o', folder)).toBe('status 141\n');
  expect(await readdir(folder)).toEqual(['01-samasthiti.svg']);
  expect(await readFile(join(folder, '01-samasthiti.svg'), 'utf8')).toMatch(/<\/svg>\s*$/);
});
