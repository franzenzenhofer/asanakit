import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The machine's own git settings (hooks, signing, ignore rules) must not reach these repositories. */
Object.assign(process.env, {
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
});

export const git = (where: string, ...args: string[]): string =>
  execFileSync('git', ['-C', where, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

export const commit = async (where: string, name: string): Promise<void> => {
  await writeFile(join(where, name), name);
  git(where, 'add', name);
  git(where, 'commit', '-m', `Add ${name}`);
};

export interface Repository {
  readonly folder: string;
  /** The tree that deploys or releases. */
  readonly tree: string;
  /** Somebody else's clone of the same remote. */
  readonly other: string;
}

/** A remote with one commit on main, and two clones of it. */
export const makeRepository = async (): Promise<Repository> => {
  const folder = await mkdtemp(join(tmpdir(), 'asanakit-repository-'));
  const [tree, other, remote] = [join(folder, 'tree'), join(folder, 'other'), join(folder, 'remote.git')];
  git(folder, 'init', '--bare', '--initial-branch=main', remote);
  git(folder, 'clone', remote, tree);
  git(tree, 'switch', '-C', 'main');
  await commit(tree, 'first.txt');
  git(tree, 'push', 'origin', 'main');
  git(folder, 'clone', remote, other);
  return { folder, tree, other };
};
