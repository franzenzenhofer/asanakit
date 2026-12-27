/**
 * Publishes all packages to npm in one version and tags the commit.
 *
 *   npm run release                        checks everything that is quick to check, prints the plan, changes nothing
 *   npm run release -- --publish 1.0.0     does it; the version is typed by hand, because npm never takes one back
 *
 * Before it, `npm run release:version` raises the version, and that commit goes to main like any other.
 * If it breaks off half way, the same command goes on where it stopped, from the commit with the tag. That one may be behind main by
 * then; every other release starts from the last commit of main. `npm run release` says what to type.
 *
 * Order, access, two-factor login and skipping what is on npm already are the work of changesets. This file adds what
 * changesets does not look at: the state of the tree, our gates, the one tag and the one changelog.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { CHANGELOG_FILE, entryOf } from './changelog.js';
import { assertAllPublished } from './published-schemas.js';
import { assertNothingIgnoredIn, assertTip, commitOnMain, FETCHED_MAIN, git } from './pushed-commit.js';
import { GATES, LAST_CHECK, lockstepVersion, outwardSteps, planText, readPackages, type Release } from './release-plan.js';
import { reportFailure, run, runQuietly } from './step.js';

/** The folders that are packed as they lie there. All others are built from what is committed. */
const PACKED_AS_THEY_ARE = ['packages/library/poses', 'packages/library/revisions'];

const LOGGED_IN = { command: ['npm', 'whoami'], refusal: 'npm does not know who you are: run `npm login`, then release again.' } as const;

const assertOnMain = (tree: string): void => {
  const branch = git(tree, 'branch', '--show-current');
  if (branch !== 'main') throw new Error(`This tree is on ${branch || 'no branch'}, not on main: release from main.`);
};

/** Changesets asks npm for every package. A package that npm does not know yet is missing, every other failure is an error. */
const missingOnNpm = (tree: string): readonly string[] => {
  const folder = mkdtempSync(join(tmpdir(), 'asanakit-release-'));
  try {
    const file = join(folder, 'plan.json');
    runQuietly(tree, {
      command: ['npx', '--no', '--', 'changeset', 'publish-plan', '--output', file],
      refusal: 'npm could not be asked which versions it has: see above, then release again.',
    });
    const { plan } = JSON.parse(readFileSync(file, 'utf8')) as { plan: readonly (readonly { name: string }[])[] };
    return plan.flat().map(({ name }) => name);
  } finally {
    rmSync(folder, { recursive: true });
  }
};

const tagOnOrigin = (tree: string, version: string, commit: string): Release['tag'] => {
  const ref = `refs/tags/v${version}`;
  // A tag with a message is an object of its own, and git lists the commit behind it, `^{}`, as the last line.
  const lines = git(tree, 'ls-remote', 'origin', ref, `${ref}^{}`).split('\n');
  const found = lines.at(-1)?.split('\t')[0];
  if (!found) return 'absent';
  if (found === commit) return 'here';
  // Asked this way because a commit that is not on main may be unknown here, and git ends with an error then.
  return git(tree, 'rev-list', FETCHED_MAIN).split('\n').includes(found) ? 'on main' : 'elsewhere';
};

const examine = (tree: string): Release => {
  for (const folder of PACKED_AS_THEY_ARE) assertNothingIgnoredIn(tree, folder, 'release');
  const found = commitOnMain(tree, 'release');
  const { commit, isTip } = found;
  const packages = readPackages(tree);
  const version = lockstepVersion(packages);
  const tag = tagOnOrigin(tree, version, commit);
  if (tag !== 'here') {
    assertOnMain(tree);
    assertTip(found, 'release');
  }
  assertAllPublished(tree);
  const changes = entryOf(readFileSync(join(tree, CHANGELOG_FILE), 'utf8'), version);
  return { version, commit, isTip, packages: packages.map(({ name }) => name), missing: missingOnNpm(tree), tag, changes };
};

const publish = (tree: string, { commit }: Release): void => {
  runQuietly(tree, LOGGED_IN);
  for (const gate of GATES) run(tree, gate);
  // The gates take minutes: the tree, main and npm may have changed meanwhile.
  const now = examine(tree);
  if (now.commit !== commit) throw new Error('HEAD moved while the gates ran: release again, so that the gates check the new commit.');
  console.log(planText(now));
  for (const step of [...outwardSteps(now), LAST_CHECK]) run(tree, step);
};

const release = (tree: string, confirmed: string | undefined): string => {
  const found = examine(tree);
  console.log(planText(found));
  if (confirmed === undefined) return `This was only the plan, nothing is changed. To do it: npm run release -- --publish ${found.version}`;
  if (confirmed !== found.version) throw new Error(`--publish confirms ${confirmed}, but the version of this tree is ${found.version}.`);
  publish(tree, found);
  return `${found.version} is on npm, from commit ${found.commit}.`;
};

try {
  const { values } = parseArgs({ options: { publish: { type: 'string' } } });
  console.log(release(fileURLToPath(new URL('..', import.meta.url)), values.publish));
} catch (error) {
  reportFailure(error);
}
