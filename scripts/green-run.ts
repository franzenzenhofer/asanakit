/** GitHub runs every gate for each commit on main. Whoever deploys trusts that run and does not repeat it. */
import { execFileSync } from 'node:child_process';

/** The workflow with every gate, and with the tests in a browser that `npm run verify` leaves out. */
const WORKFLOW = 'ci.yml';

/** A run as `gh run list` tells of it. `conclusion` is empty as long as it is not over. */
export interface GatesRun {
  readonly headSha: string;
  readonly status: string;
  readonly conclusion: string;
  readonly url: string;
}

const BY_HAND = 'or run the gates here with `npm run deploy -- --verify`';

/** Throws one sentence that says what to do unless the last run for this very commit is green. `runs` has the newest first. */
export const assertGreen = (runs: readonly GatesRun[], commit: string): void => {
  const run = runs.find(({ headSha }) => headSha === commit);
  if (run === undefined) throw new Error(`GitHub has no run for ${commit}: wait until it starts, ${BY_HAND}.`);
  if (run.status !== 'completed') throw new Error(`The gates still run on GitHub, see ${run.url}: wait for them, ${BY_HAND}.`);
  if (run.conclusion !== 'success') {
    throw new Error(`The gates are not green on GitHub (${run.conclusion}), see ${run.url}: push a fix, then deploy again.`);
  }
};

/** The runs for a push of this commit to main. A run for a pull request tests a merge and not the commit. */
export const runsOf = (tree: string, commit: string): readonly GatesRun[] => {
  const asked = ['run', 'list', '--workflow', WORKFLOW, '--branch', 'main', '--event', 'push', '--commit', commit];
  try {
    const answer = execFileSync('gh', [...asked, '--json', 'headSha,status,conclusion,url'], { cwd: tree, encoding: 'utf8' });
    return JSON.parse(answer) as readonly GatesRun[];
  } catch (cause) {
    throw new Error(`GitHub cannot be asked for its run: check the network and \`gh auth status\`, ${BY_HAND}.`, { cause });
  }
};
