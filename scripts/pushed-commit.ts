/** What leaves this machine comes from a commit that everybody can see. Deploying and releasing ask here. */
import { execFileSync } from 'node:child_process';

/** What the caller wants to do. It ends the sentence that tells how to go on. */
export type Purpose = 'deploy' | 'release' | 'raise the version';

export const git = (tree: string, ...args: string[]): string =>
  execFileSync('git', ['-C', tree, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

export const assertCommitted = (tree: string, purpose: Purpose): void => {
  // Asked for by name, because a git setting can hide new files and the build would still pick them up.
  if (git(tree, 'status', '--porcelain', '--untracked-files=all') === '') return;
  throw new Error(`This tree has changes that are not committed: commit and push them, then ${purpose} again.`);
};

/** An ignored file is in no commit, and `git status` does not show it. */
export const assertNothingIgnoredIn = (tree: string, folder: string, purpose: Purpose): void => {
  const ignored = git(tree, 'ls-files', '--others', '--ignored', '--exclude-standard', '--', folder);
  if (ignored === '') return;
  throw new Error(`Git ignores ${ignored.split('\n').join(', ')}, but it would go out with the rest of ${folder}: move it out, then ${purpose} again.`);
};

const fetchMain = (tree: string, purpose: Purpose): void => {
  try {
    git(tree, 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  } catch (cause) {
    throw new Error(`origin/main cannot be fetched: check the network and \`git remote -v\`, then ${purpose} again.`, { cause });
  }
};

const assertPushed = (tree: string, purpose: Purpose): void => {
  const count = (range: string): number => Number(git(tree, 'rev-list', '--count', range));
  const ahead = count('origin/main..HEAD');
  const behind = count('HEAD..origin/main');
  if (ahead > 0 && behind > 0) {
    throw new Error(`HEAD and origin/main have gone separate ways: rebase onto origin/main, push, then ${purpose} again.`);
  }
  if (ahead > 0) throw new Error(`HEAD is not on origin/main: push it to main, then ${purpose} again.`);
  if (behind > 0) throw new Error(`HEAD is behind origin/main: update this tree to origin/main, then ${purpose} again.`);
};

/** The commit of a clean tree that is equal to origin/main. Throws one sentence that says what to do otherwise. */
export const pushedCommit = (tree: string, purpose: Purpose): string => {
  assertCommitted(tree, purpose);
  fetchMain(tree, purpose);
  assertPushed(tree, purpose);
  return git(tree, 'rev-parse', 'HEAD');
};
