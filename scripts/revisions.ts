/**
 * The versions of the bundled poses, one file for each under packages/library/revisions/, so that a sheet keeps the
 * drawing it was made with.
 *
 *   npm run revisions:update     in the commit that changes a pose, and again after a rebase
 *
 * A version counts as published when it is on main, because main is what gets released and deployed. After the command
 * the folder holds the versions that are on origin/main and the poses as they are now, and nothing else. So a draft
 * that was recorded on the way goes by itself, and what was published stays. Nothing else writes the folder; tests compare.
 * Only versions of the present format count. With a new format the folder starts again, because nobody can read the others.
 *
 * A file is the canonical form of the whole pose, the very text its hash is made of. So a version needs no base, and
 * anybody can check it without asanakit: the SHA-256 of the file is its name.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { canonicalPose, contentHash, FORMAT_VERSION, FormatError, parsePose, type ContentHash, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { FETCHED_MAIN, git } from './pushed-commit.js';
import { reportFailure } from './step.js';

/** The package whose poses have versions. */
export const REVISED_PACKAGE = fileURLToPath(new URL('../packages/library', import.meta.url));

const INDEX = 'revisions/index.json';

/** A line of the index: which pose has which version. */
interface Entry {
  readonly id: string;
  readonly hash: ContentHash;
}

/** One version of a pose, with the text of its file. */
export interface Revision extends Entry {
  readonly text: string;
}

/** The hashes of the versions by the id of the pose, the oldest first. */
type Index = Readonly<Record<string, readonly ContentHash[]>>;

export const revisionOf = async (pose: PoseSpec): Promise<Revision> =>
  ({ id: pose.id, hash: await contentHash(pose), text: canonicalPose(pose) });

const entriesOf = (index: Index): readonly Entry[] =>
  Object.entries(index).flatMap(([id, hashes]) => hashes.map((hash) => ({ id, hash })));

const indexOf = (entries: readonly Entry[]): Index =>
  Object.fromEntries([...new Set(entries.map(({ id }) => id))].sort()
    .map((id) => [id, entries.filter((entry) => entry.id === id).map(({ hash }) => hash)]));

const hashOfText = (text: string): string => `sha256:${createHash('sha256').update(text).digest('hex')}`;

/** The files of the folder, without those that the system puts into every folder. */
const filesIn = async (library: string): Promise<ReadonlySet<string>> =>
  new Set((await readdir(join(library, 'revisions'))).filter((name) => !name.startsWith('.')).sort().map((name) => `revisions/${name}`));

/** The text has its hash. Now the one reader has to find the same pose in it. */
const problemOfPose = async (text: string, { id, hash }: Entry): Promise<string | undefined> => {
  const path = revisionPath(hash);
  try {
    const pose = parsePose(text, path);
    if (pose.id !== id) return `${path} is a version of ${pose.id}, and the index lists it as one of ${id}`;
    const now = await contentHash(pose);
    return now === hash ? undefined : `${path} has the hash ${now} in the present format`;
  } catch (error) {
    if (error instanceof FormatError) return error.message;
    throw error;
  }
};

const problemOfFile = async (library: string, files: ReadonlySet<string>, entry: Entry): Promise<string | undefined> => {
  const path = revisionPath(entry.hash);
  if (!files.has(path)) return `${path} is gone, and the index lists it as a version of ${entry.id}`;
  const text = await readFile(join(library, path), 'utf8');
  const found = hashOfText(text);
  return found === entry.hash ? problemOfPose(text, entry) : `${path} was changed: its text has the hash ${found}`;
};

const notRecorded = async (pose: PoseSpec, index: Index): Promise<string | undefined> => {
  const hash = await contentHash(pose);
  return index[pose.id]?.includes(hash) === true ? undefined : `${pose.id} is not recorded as it is now, with the hash ${hash}`;
};

/** Everything that is wrong with the folder of this package, and every one of these poses that it does not have as it is now. */
export const revisionProblems = async (library: string, poses: readonly PoseSpec[]): Promise<readonly string[]> => {
  const index = JSON.parse(await readFile(join(library, INDEX), 'utf8')) as Index;
  const files = await filesIn(library);
  const entries = entriesOf(index);
  const listed = new Set([INDEX, ...entries.map(({ hash }) => revisionPath(hash))]);
  const strangers = [...files].filter((path) => !listed.has(path)).map((path) => `${path} is not in the index`);
  const problems = await Promise.all([
    ...entries.map((entry) => problemOfFile(library, files, entry)),
    ...poses.map((pose) => notRecorded(pose, index)),
  ]);
  return [...strangers, ...problems.filter((problem) => problem !== undefined)];
};

/** Makes the folder hold exactly these versions. */
export const writeRevisions = async (library: string, revisions: readonly Revision[]): Promise<void> => {
  const each = [...new Map(revisions.map((revision) => [revision.hash, revision])).values()];
  await rm(join(library, 'revisions'), { recursive: true, force: true });
  await mkdir(join(library, 'revisions'));
  await Promise.all(each.map(({ hash, text }) => writeFile(join(library, revisionPath(hash)), text)));
  await writeFile(join(library, INDEX), `${JSON.stringify(indexOf(each), null, 2)}\n`);
};

/** The paths of the versions on main that the present format can read. Git finds them in one go, by how each of them begins. */
const readablePaths = (library: string): ReadonlySet<string> => {
  const found = spawnSync('git', ['-C', library, 'grep', '--files-with-matches', '--fixed-strings', `"asanakit":${FORMAT_VERSION},`, FETCHED_MAIN, '--', './revisions'], { encoding: 'utf8' });
  // It ends with 1 when there is none.
  if (found.status !== 0 && found.status !== 1) throw new Error(`git cannot search the versions on origin/main: ${found.stderr}`);
  return new Set(found.stdout.split('\n').map((line) => line.slice(FETCHED_MAIN.length + 1)));
};

const publishedIndex = (library: string): Index => {
  try {
    git(library, 'rev-parse', '--verify', '--quiet', FETCHED_MAIN);
  } catch (cause) {
    throw new Error('origin/main is not known here: run `git fetch origin`, then `npm run revisions:update` again.', { cause });
  }
  // `./` counts from this folder, wherever the repository begins.
  if (git(library, 'ls-tree', '--name-only', FETCHED_MAIN, `./${INDEX}`) === '') return {};
  const readable = readablePaths(library);
  const index = JSON.parse(git(library, 'show', `${FETCHED_MAIN}:./${INDEX}`)) as Index;
  return indexOf(entriesOf(index).filter(({ hash }) => readable.has(revisionPath(hash))));
};

/** The versions on main. Their texts are read from this tree, because the hash says whether one is the right one. */
const publishedRevisions = (library: string, published: Index, here: ReadonlySet<string>): Promise<readonly Revision[]> =>
  Promise.all(entriesOf(published).map(async (entry) => {
    const path = revisionPath(entry.hash);
    const text = here.has(path) ? await readFile(join(library, path), 'utf8') : '';
    if (hashOfText(text) === entry.hash) return { ...entry, text };
    throw new Error(`${path} is on origin/main, and here it is missing or changed: rebase onto origin/main, or bring the file back.`);
  }));

/** Leaves the versions that are on main and these poses, and says what that changed. */
export const updateRevisions = async (library: string, poses: readonly PoseSpec[]): Promise<string> => {
  const published = publishedIndex(library);
  await mkdir(join(library, 'revisions'), { recursive: true });
  const before = await filesIn(library);
  const revisions = [...await publishedRevisions(library, published, before), ...await Promise.all(poses.map(revisionOf))];
  await writeRevisions(library, revisions);
  const after = await filesIn(library);
  const added = [...after].filter((path) => path !== INDEX && !before.has(path)).length;
  const dropped = [...before].filter((path) => !after.has(path)).length;
  return `versions of poses: ${after.size - 1}, added ${added}, dropped ${dropped}`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(await updateRevisions(REVISED_PACKAGE, [...bundledLibrary().poses.values()]));
  } catch (error) {
    reportFailure(error);
  }
}
