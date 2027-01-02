import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { checkAndRemember, isChecked } from '../../scripts/checked-tree.js';
import { commit, git, makeRepository } from './temp-repository.js';

let folder: string;
let tree: string;

beforeEach(async () => {
  ({ folder, tree } = await makeRepository());
});

afterEach(() => rm(folder, { recursive: true, force: true }));

const green = (): Promise<void> => Promise.resolve();

it('knows a state that passed, also in another worktree, and no other state', async () => {
  expect(isChecked(tree)).toBe(false);
  await checkAndRemember(tree, green);
  expect(isChecked(tree)).toBe(true);
  const worktree = join(folder, 'worktree');
  git(tree, 'worktree', 'add', '-b', 'side', worktree);
  expect(isChecked(worktree)).toBe(true);
  await commit(tree, 'second.txt');
  expect(isChecked(tree)).toBe(false);
});

it('does not remember a state that failed', async () => {
  await expect(checkAndRemember(tree, () => Promise.reject(new Error('red')))).rejects.toThrow('red');
  expect(isChecked(tree)).toBe(false);
});

it('does not remember files that are not committed, and does not take them for the commit', async () => {
  await writeFile(join(tree, 'new.txt'), 'new');
  await checkAndRemember(tree, green);
  git(tree, 'add', 'new.txt');
  git(tree, 'commit', '--quiet', '-m', 'new');
  expect(isChecked(tree)).toBe(false);
  await checkAndRemember(tree, green);
  await writeFile(join(tree, 'new.txt'), 'changed');
  expect(isChecked(tree)).toBe(false);
});

it('does not remember a state that changed while it was checked', async () => {
  await checkAndRemember(tree, () => commit(tree, 'meanwhile.txt').then(() => undefined));
  expect(isChecked(tree)).toBe(false);
});
