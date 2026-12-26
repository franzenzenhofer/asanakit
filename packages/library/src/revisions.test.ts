import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { findRevision, getRevision } from './node.js';
import { revisionPath } from './revisions.js';

const DIGITS = '0123456789abcdef'.repeat(4);
const HASH = `sha256:${DIGITS}`;

const index = JSON.parse(await readFile(new URL('../revisions/index.json', import.meta.url), 'utf8')) as Record<string, string[]>;

test('a version of a pose has one path, in the package and on the site', () => {
  expect(revisionPath(HASH)).toBe(`revisions/${DIGITS}.pose.json`);
});

test.each(['', 'tadasana', DIGITS, HASH.toUpperCase(), `${HASH}0`, `${HASH}\n`, 'sha256:../../package.json'])(
  '%j is no hash, so it leads to no file',
  async (text) => {
    expect(() => revisionPath(text)).toThrow(`${JSON.stringify(text)} is no content hash`);
    await expect(getRevision(text)).rejects.toThrow('is no content hash');
  },
);

test('every hash of the index gives the text that has this hash: nobody needs the engine to check it', async () => {
  const hashes = Object.values(index).flat();
  expect(hashes.length).toBeGreaterThan(0);
  for (const hash of hashes) {
    expect(`sha256:${createHash('sha256').update(await getRevision(hash)).digest('hex')}`).toBe(hash);
  }
});

test('a hash that no version has is an error that names it, and no other version comes instead', async () => {
  await expect(getRevision(HASH)).rejects.toThrow(`The library has no version of a pose with the hash ${HASH}`);
  expect(await findRevision(HASH)).toBeUndefined();
});
