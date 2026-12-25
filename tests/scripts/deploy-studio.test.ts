import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveConfig } from 'vite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BUILD_SCRIPT, deployableCommit, PUBLIC_FOLDER, SITE_FOLDER } from '../../scripts/deploy-studio.js';

/** The machine's own git settings (hooks, signing, ignore rules) must not reach these repositories. */
Object.assign(process.env, {
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
});

let folder: string;
/** The tree that deploys. */
let tree: string;
/** Somebody else's clone of the same remote. */
let other: string;

const git = (where: string, ...args: string[]): string =>
  execFileSync('git', ['-C', where, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const commit = async (where: string, name: string): Promise<void> => {
  await writeFile(join(where, name), name);
  git(where, 'add', name);
  git(where, 'commit', '-m', `Add ${name}`);
};

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'deploy-'));
  tree = join(folder, 'tree');
  other = join(folder, 'other');
  const remote = join(folder, 'remote.git');
  git(folder, 'init', '--bare', '--initial-branch=main', remote);
  git(folder, 'clone', remote, tree);
  git(tree, 'switch', '-C', 'main');
  await commit(tree, 'first.txt');
  git(tree, 'push', 'origin', 'main');
  git(folder, 'clone', remote, other);
});

afterEach(() => rm(folder, { recursive: true, force: true }));

describe('the commit that may be deployed', () => {
  it('is HEAD when the tree is clean and equal to origin/main', () => {
    expect(deployableCommit(tree)).toBe(git(tree, 'rev-parse', 'HEAD'));
  });

  it('is found from another branch in a worktree too', () => {
    const worktree = join(folder, 'worktree');
    git(tree, 'worktree', 'add', '-b', 'side', worktree);
    expect(deployableCommit(worktree)).toBe(git(tree, 'rev-parse', 'main'));
  });

  it('is refused when a tracked file is changed', async () => {
    await writeFile(join(tree, 'first.txt'), 'changed');
    expect(() => deployableCommit(tree)).toThrow(/not committed: commit/);
  });

  it('is refused when a new file is not added, even if git is told to hide those', async () => {
    git(tree, 'config', 'status.showUntrackedFiles', 'no');
    await writeFile(join(tree, 'new.txt'), 'new');
    expect(() => deployableCommit(tree)).toThrow(/not committed: commit/);
  });

  it('is refused when git ignores a file that the build would copy to the site', async () => {
    await writeFile(join(tree, '.git/info/exclude'), '*.log\n');
    await mkdir(join(tree, PUBLIC_FOLDER), { recursive: true });
    await writeFile(join(tree, 'elsewhere.log'), 'stays here');
    expect(deployableCommit(tree)).toBe(git(tree, 'rev-parse', 'HEAD'));
    await writeFile(join(tree, PUBLIC_FOLDER, 'private.log'), 'would go live');
    expect(() => deployableCommit(tree)).toThrow(/private\.log.*move it out/);
  });

  it('is refused when HEAD is not pushed', async () => {
    await commit(tree, 'second.txt');
    expect(() => deployableCommit(tree)).toThrow(/not on origin\/main: push/);
  });

  it('is refused when somebody else has pushed since the last fetch', async () => {
    await commit(other, 'theirs.txt');
    git(other, 'push', 'origin', 'main');
    expect(() => deployableCommit(tree)).toThrow(/behind origin\/main: update/);
  });

  it('is refused when both sides have moved', async () => {
    await commit(other, 'theirs.txt');
    git(other, 'push', 'origin', 'main');
    await commit(tree, 'second.txt');
    expect(() => deployableCommit(tree)).toThrow(/separate ways: rebase/);
  });

  it('is refused when origin cannot be reached', () => {
    git(tree, 'remote', 'set-url', 'origin', join(folder, 'gone.git'));
    expect(() => deployableCommit(tree)).toThrow(/cannot be fetched: check/);
  });
});

describe('the folder that is uploaded', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));

  it('is the one the build of the Studio writes', async () => {
    const { scripts } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(scripts[BUILD_SCRIPT]).toContain('-w apps/studio');
    const { build, publicDir } = await resolveConfig({ configFile: join(root, 'apps/studio/vite.config.ts') }, 'build');
    expect(build.outDir).toBe(join(root, SITE_FOLDER));
    expect(publicDir).toBe(join(root, PUBLIC_FOLDER));
  });
});
