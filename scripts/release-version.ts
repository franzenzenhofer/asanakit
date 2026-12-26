/**
 * Raises the version of all packages, of what they need of each other, and of the app, closes the changelog entry, and
 * puts the schemas that are new on the list of the published ones.
 *
 *   npm run release:version -- major       or minor, or patch; CHANGELOG.md says which one is right
 *
 * It only changes files. Read the diff, commit it, push it to main, then `npm run release`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANGELOG_FILE, closeUnreleased, entryOf, UNRELEASED } from './changelog.js';
import { assertCommitted } from './pushed-commit.js';
import { assertPromisesKept, publishSchemas } from './published-schemas.js';
import { lockstepVersion, readPackages } from './release-plan.js';
import { reportFailure, runQuietly, type Step } from './step.js';

/** Any package would do: .changeset/config.json ties all of them to one version. */
const ANY_PACKAGE = '@franzenzenhofer/asanakit';

/** The npm of our CI. Another one writes a lockfile that `npm ci` refuses there. */
const LOCKFILE: Step = {
  command: ['npx', '--yes', 'npm@10.9.4', 'install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'],
  refusal: 'The versions are raised, but package-lock.json is not: see above, run `git restore .`, then raise the version again.',
};

const changeset = (...args: string[]): Step => ({
  command: ['npx', '--no', '--', 'changeset', ...args],
  refusal: 'changesets could not raise the version: see above, and look at `git status` before you try again.',
});

/** Gives the new version. The lockfile is a step of its own, because it needs the network. */
export const raiseVersions = (tree: string, bump: string | undefined): string => {
  if (bump !== 'major' && bump !== 'minor' && bump !== 'patch') throw new Error('Say what to raise: npm run release:version -- major, minor or patch.');
  assertCommitted(tree, 'raise the version');
  const file = join(tree, CHANGELOG_FILE);
  const changelog = readFileSync(file, 'utf8');
  entryOf(changelog, UNRELEASED);
  assertPromisesKept(tree);
  runQuietly(tree, changeset('add', `--${bump}`, ANY_PACKAGE, '--message', 'See CHANGELOG.md'));
  runQuietly(tree, changeset('version'));
  const version = lockstepVersion(readPackages(tree));
  writeFileSync(file, closeUnreleased(changelog, version, new Date().toISOString().slice(0, 10)));
  publishSchemas(tree);
  return version;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const tree = fileURLToPath(new URL('..', import.meta.url));
    const version = raiseVersions(tree, process.argv[2]);
    runQuietly(tree, LOCKFILE);
    console.log(`Everything says ${version} now. Read the diff, commit it, push it to main, then: npm run release`);
  } catch (error) {
    reportFailure(error);
  }
}
