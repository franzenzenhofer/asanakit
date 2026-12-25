/**
 * Puts the Studio live at https://asanakit.franzai.com/.
 *
 *   npm run deploy     only from a clean tree whose HEAD is origin/main, and only when every gate passes
 *
 * It works from the main checkout and from a worktree on any branch: the commit
 * counts, not the name of the branch.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** Cloudflare Pages puts a deployment of this branch on the live address; any other name only makes a preview. */
const LIVE_BRANCH = 'main';

/** The script of the root package.json that builds the Studio, and the folder it leaves the site in. */
export const BUILD_SCRIPT = 'studio:build';
export const SITE_FOLDER = 'dist/editor';

/** Vite copies everything in here to the site as it is. */
export const PUBLIC_FOLDER = 'apps/studio/public';

const git = (tree: string, ...args: string[]): string =>
  execFileSync('git', ['-C', tree, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const assertCommitted = (tree: string): void => {
  // Asked for by name, because a git setting can hide new files and the build would still pick them up.
  if (git(tree, 'status', '--porcelain', '--untracked-files=all') === '') return;
  throw new Error('This tree has changes that are not committed: commit and push them, then deploy again.');
};

/** An ignored file is in no commit, and `git status` does not show it. */
const assertNothingIgnoredGoesLive = (tree: string): void => {
  const ignored = git(tree, 'ls-files', '--others', '--ignored', '--exclude-standard', '--', PUBLIC_FOLDER);
  if (ignored === '') return;
  throw new Error(`Git ignores ${ignored.split('\n').join(', ')}, but the build would copy it to the site: move it out, then deploy again.`);
};

const fetchMain = (tree: string): void => {
  try {
    git(tree, 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  } catch (cause) {
    throw new Error('origin/main cannot be fetched: check the network and `git remote -v`, then deploy again.', { cause });
  }
};

const assertPushed = (tree: string): void => {
  const count = (range: string): number => Number(git(tree, 'rev-list', '--count', range));
  const ahead = count('origin/main..HEAD');
  const behind = count('HEAD..origin/main');
  if (ahead > 0 && behind > 0) {
    throw new Error('HEAD and origin/main have gone separate ways: rebase onto origin/main, push, then deploy again.');
  }
  if (ahead > 0) throw new Error('HEAD is not on origin/main: push it to main, then deploy again.');
  if (behind > 0) throw new Error('HEAD is behind origin/main: update this tree to origin/main, then deploy again.');
};

/** The commit this tree stands for. Throws one sentence that says what to do when it may not go live. */
export const deployableCommit = (tree: string): string => {
  assertCommitted(tree);
  assertNothingIgnoredGoesLive(tree);
  fetchMain(tree);
  assertPushed(tree);
  return git(tree, 'rev-parse', 'HEAD');
};

interface Step {
  readonly command: readonly [string, ...string[]];
  readonly refusal: string;
}

const run = (tree: string, { command: [program, ...args], refusal }: Step): void => {
  const { status } = spawnSync(program, args, { cwd: tree, stdio: 'inherit' });
  if (status !== 0) throw new Error(refusal);
};

const upload = (commit: string): Step => ({
  command: [
    'npx', '--no', '--', 'wrangler', 'pages', 'deploy', SITE_FOLDER,
    '--project-name', 'asanakit', '--branch', LIVE_BRANCH, '--commit-hash', commit,
  ],
  refusal: 'Cloudflare did not take the upload: fix what wrangler reports above, then deploy again.',
});

const deployStudio = (tree: string): string => {
  const commit = deployableCommit(tree);
  run(tree, {
    command: ['npm', 'run', 'verify'],
    refusal: 'A gate failed: fix what it reports above, commit and push the fix, then deploy again.',
  });
  // The gates take minutes, and another program may touch the tree or its output
  // meanwhile. So the build that goes up is made now, and the tree is checked after it.
  run(tree, {
    command: ['npm', 'run', BUILD_SCRIPT],
    refusal: 'The Studio build failed: fix what it reports above, commit and push the fix, then deploy again.',
  });
  if (deployableCommit(tree) !== commit) {
    throw new Error('HEAD moved while the gates ran: deploy again, so that the gates check the new commit.');
  }
  run(tree, upload(commit));
  return commit;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(`Commit ${deployStudio(fileURLToPath(new URL('..', import.meta.url)))} is live.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
