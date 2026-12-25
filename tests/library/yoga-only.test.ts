import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const ROOT = new URL('../../', import.meta.url);

/** Words of the second subject this repo once had. "surface" is an ordinary word and stays allowed. */
const REMOVED_WORDS = /surf(?!ace)|discipline/i;

/** The plan, its audit and the changelog tell what was removed, and this file has to name the words. */
const MAY_NAME_THEM = /^docs\/roadmap\/|^CHANGELOG\.md$|^tests\/library\/yoga-only\.test\.ts$/;

const git = (...args: string[]): string => execFileSync('git', args, { cwd: fileURLToPath(ROOT), encoding: 'utf8' });

// Tracked files that are still there: one being removed stays listed until the removal is staged.
const trackedFiles = (): string[] => {
  const listed = (...args: string[]): string[] => git('ls-files', '-z', ...args).split('\0').filter((path) => path !== '');
  const deleted = new Set(listed('--deleted'));
  return listed().filter((path) => !deleted.has(path));
};

const hitsIn = async (path: string): Promise<string[]> => {
  const inName = REMOVED_WORDS.test(path) ? [`${path} (file name)`] : [];
  const text = await readFile(new URL(encodeURI(path), ROOT), 'utf8');
  // Pictures and other binary files hold zero bytes; text files never do.
  if (text.includes('\0')) return inName;
  const inText = text.split('\n').flatMap((line, i) => (REMOVED_WORDS.test(line) ? [`${path}:${i + 1}: ${line.trim()}`] : []));
  return [...inName, ...inText];
};

describe('yoga only', () => {
  test('no tracked file names the subject that was removed', async () => {
    const files = trackedFiles().filter((path) => !MAY_NAME_THEM.test(path));
    expect(files).toContain('README.md');
    expect((await Promise.all(files.map(hitsIn))).flat()).toEqual([]);
  });
});
