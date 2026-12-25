/**
 * Puts the Studio live at https://asanakit.franzai.com/.
 *
 *   npm run deploy     only from a clean tree whose HEAD is origin/main, and only when every gate passes
 *
 * It works from the main checkout and from a worktree on any branch: the commit
 * counts, not the name of the branch.
 */
import { fileURLToPath } from 'node:url';
import { assertNothingIgnoredIn, pushedCommit } from './pushed-commit.js';
import { reportFailure, run, type Step } from './step.js';

/** Cloudflare Pages puts a deployment of this branch on the live address; any other name only makes a preview. */
const LIVE_BRANCH = 'main';

/** The script of the root package.json that builds the Studio, and the folder it leaves the site in. */
export const BUILD_SCRIPT = 'studio:build';
export const SITE_FOLDER = 'dist/editor';

/** Vite copies everything in here to the site as it is. */
export const PUBLIC_FOLDER = 'apps/studio/public';

/** The commit this tree stands for. Throws one sentence that says what to do when it may not go live. */
export const deployableCommit = (tree: string): string => {
  assertNothingIgnoredIn(tree, PUBLIC_FOLDER, 'deploy');
  return pushedCommit(tree, 'deploy');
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
    reportFailure(error);
  }
}
