import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

let answered = false;

test('a test that only calculates leaves something waiting', () => {
  setImmediate(() => { answered = true; });
  expect(answered).toBe(false);
});

test('and before the next one begins, the worker has seen to it', () => {
  expect(answered).toBe(true);
});

test.each(globSync('{packages,apps}/*/vitest.config.ts', { cwd: ROOT }))('%s has the pause too', (path) => {
  expect(readFileSync(`${ROOT}${path}`, 'utf8')).toContain("setupFiles: ['../../tests/pause.ts']");
});
