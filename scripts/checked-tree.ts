/** Which states of the repository passed `npm run check`, so that nobody checks the same one twice. */
import { resolve } from 'node:path';
import { git } from './pushed-commit.js';
import { openStore, type Store } from './sweep/store.js';

/** Beside the history of git, so all worktrees of a repository share it. */
const storeOf = (tree: string): Store => openStore(resolve(tree, git(tree, 'rev-parse', '--git-common-dir'), 'asanakit-checked'), 'green');

/** The hash of everything that is committed in HEAD. Two commits with the same files have the same one. */
const stateOf = (tree: string): string => git(tree, 'rev-parse', 'HEAD^{tree}');

const isCommitted = (tree: string): boolean => git(tree, 'status', '--porcelain', '--untracked-files=all') === '';

export const isChecked = (tree: string): boolean => isCommitted(tree) && storeOf(tree).has(stateOf(tree));

/** Runs the check, which throws when something is wrong, and remembers the state if it was committed and stayed the same. */
export const checkAndRemember = async (tree: string, check: () => Promise<void>): Promise<void> => {
  const before = isCommitted(tree) ? stateOf(tree) : undefined;
  await check();
  if (before !== undefined && isCommitted(tree) && stateOf(tree) === before) storeOf(tree).add([before]);
};
