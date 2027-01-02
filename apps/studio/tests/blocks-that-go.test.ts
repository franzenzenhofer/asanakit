import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BLOCKS_THAT_GO } from './blocks-that-go.js';

const SOURCE = fileURLToPath(new URL('../src/', import.meta.url));

/** The page of the blocks shows them until they are gone, and is no user. */
const files = globSync('**/*.{ts,tsx}', { cwd: SOURCE }).filter((name) => !name.includes('.test.') && !name.startsWith('kit/')).sort();
const usersOf = (block: string): string[] => {
  const asked = new RegExp(`from '(?:[./]*/ui|\\.)/${block}\\.js'`);
  return files.filter((name) => asked.test(readFileSync(join(SOURCE, name), 'utf8')));
};

describe('a block that goes', () => {
  it.each(Object.entries(BLOCKS_THAT_GO))('%s has the users that are named, no new one and at least one', (block, { users }) => {
    expect(usersOf(block)).toEqual(users);
    expect(users).not.toEqual([]);
  });
});
