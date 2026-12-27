/** Decides whether a release may go on, and with which steps. Nothing in here changes anything. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Step } from './step.js';

export interface Package {
  readonly name: string;
  readonly version: string;
  readonly dependencies?: Readonly<Record<string, string>>;
}

export interface Release {
  readonly version: string;
  readonly commit: string;
  /** Whether it is the last commit on origin/main. */
  readonly isTip: boolean;
  readonly packages: readonly string[];
  /** The packages npm does not have in this version, those first that others need. */
  readonly missing: readonly string[];
  /** Where the tag of this version is on origin: nowhere, on the commit of this release, on another one of main, or on one that is not on main. */
  readonly tag: 'absent' | 'here' | 'on main' | 'elsewhere';
  /** The entry of the changelog. */
  readonly changes: string;
}

const PACKAGES = 'packages';

/** Everything in packages/ is published, nothing else is. */
export const readPackages = (tree: string): readonly Package[] =>
  readdirSync(join(tree, PACKAGES)).map((name) => JSON.parse(readFileSync(join(tree, PACKAGES, name, 'package.json'), 'utf8')) as Package);

/** The one version of all packages. They are tested together, so each may only bring the others of the same release. */
export const lockstepVersion = (packages: readonly Package[]): string => {
  const [version, ...others] = new Set(packages.map((one) => one.version));
  if (version === undefined || others.length > 0) {
    const found = packages.map((one) => `${one.name} ${one.version}`).join(', ');
    throw new Error(`The packages must have one version, but there is ${found}. \`npm run release:version\` sets it.`);
  }
  const names = new Set(packages.map(({ name }) => name));
  for (const { name, dependencies = {} } of packages) {
    const loose = Object.entries(dependencies).find(([needed, range]) => names.has(needed) && range !== version);
    if (loose) throw new Error(`${name} needs ${loose[0]} ${loose[1]}, but it must be exactly ${version}.`);
  }
  return version;
};

const RAISE = '`npm run release:version -- patch`';

/** What finishes a release whose tag is on another commit of main. `npm ci` brings the tools of that commit. */
const finishCommand = (version: string): string =>
  `git fetch origin tag v${version} && git switch --detach v${version} && npm ci && npm run release -- --publish ${version}`;

/** Why the missing packages cannot come from this commit, when others are on npm already. */
const refusalOfTheRest = ({ version, tag }: Release, onNpm: string): string | undefined => {
  if (tag === 'here') return undefined;
  if (tag === 'on main') {
    return `An earlier run published a part of ${version} from the commit with the tag, and main has moved on. ${onNpm} Finish it from that commit: ${finishCommand(version)}`;
  }
  const reason = tag === 'absent' ? 'no tag says from which commit' : 'the tag is on another commit';
  return `A part of ${version} is on npm, but ${reason}, so the rest would not fit to it. ${onNpm} Raise the version with ${RAISE} and release that.`;
};

/** Why this commit cannot be the first one of a version of which nothing is on npm. */
const refusalOfTheStart = ({ version, tag, isTip }: Release): string | undefined => {
  if (!isTip) {
    return `Nothing of ${version} is on npm yet, so it starts from the last commit of main: \`git push origin --delete v${version} && git switch main && git pull\`, then release again.`;
  }
  if (tag === 'absent' || tag === 'here') return undefined;
  return `The tag v${version} is on another commit, and nothing of ${version} is on npm: take it off with \`git push origin --delete v${version}\`, then release again.`;
};

/** One sentence that says where this release stands. Throws when it may not go on. */
export const standing = (release: Release): string => {
  const { version, packages, missing, tag } = release;
  if (missing.length === 0) throw new Error(`${version} is released: every package is on npm. The next one starts with \`npm run release:version\`.`);
  const published = packages.filter((name) => !missing.includes(name));
  const onNpm = `On npm: ${published.join(', ') || 'nothing'}. Missing: ${missing.join(', ')}.`;
  const refusal = published.length > 0 ? refusalOfTheRest(release, onNpm) : refusalOfTheStart(release);
  if (refusal !== undefined) throw new Error(refusal);
  return tag === 'here' ? `An earlier run from this commit broke off, this one goes on. ${onNpm}` : `${version} is new: neither npm nor origin has it.`;
};

/** Must pass before anything leaves this machine. `verify` builds what is packed. */
export const GATES: readonly Step[] = [
  { command: ['npm', 'run', 'check:links'], refusal: 'A link in a README leads nowhere: fix what is reported above, commit and push the fix, then release again.' },
  { command: ['npm', 'run', 'verify'], refusal: 'A gate failed: fix what it reports above, commit and push the fix, then release again.' },
  { command: ['npm', 'run', 'check:packages'], refusal: 'The packages do not work outside the repository: fix what is reported above, push the fix, then release again.' },
];

/**
 * What the world sees. The tag comes first, because a tag can be taken off again and a published version cannot,
 * and because it says from which commit an interrupted release has to go on.
 */
export const outwardSteps = ({ version, commit, tag }: Release): readonly Step[] => {
  const setTag: Step = {
    command: ['git', 'push', 'origin', `${commit}:refs/tags/v${version}`],
    refusal: `The tag v${version} could not be pushed and nothing is published: see above, then release again.`,
  };
  const publish: Step = {
    command: ['npx', '--no', '--', 'changeset', 'publish', '--no-git-tag'],
    refusal: `npm did not take every package: see above, then run \`npm run release -- --publish ${version}\` again from this commit, also when main has moved on. It goes on with those that are missing.`,
  };
  return tag === 'here' ? [publish] : [setTag, publish];
};

/** The links to our own pages on npm lead to this version only once it is published, so this check cannot be a gate. */
export const LAST_CHECK: Step = {
  command: ['npm', 'run', 'check:links', '--', '--published'],
  refusal: 'Every package is published, but npm does not show all of them yet. Wait some minutes, then run `npm run check:links -- --published`.',
};

const lines = (steps: readonly Step[]): string => steps.map(({ command }) => `  ${command.join(' ')}`).join('\n');

export const planText = (release: Release): string => `Release ${release.version} from commit ${release.commit}
${standing(release)}

First the gates, then all checks once more:
${lines(GATES)}
Then, for everybody to see:
${lines(outwardSteps(release))}
And at the end:
${lines([LAST_CHECK])}
Published to npm as public packages, in this order:
${release.missing.map((name, index) => `  ${index + 1}. ${name}`).join('\n')}

What ${release.version} brings:

${release.changes}
`;
