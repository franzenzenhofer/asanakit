import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { contentHash, FORMAT_VERSION, parsePose, type ContentHash, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { revisionProblems, updateRevisions, writeRevisions } from '../../scripts/revisions.js';
import { git, makeRepository } from './temp-repository.js';

const version = (name: string, id = 'tree'): PoseSpec => parsePose(`asanakit: 4\nkind: pose\nid: ${id}\nname: ${name}\n`);

const tree = version('Tree');
const tallTree = version('Tall tree');
const boat = version('Boat', 'boat');

let folder: string;
let repository: string;
let library: string;

beforeEach(async () => {
  const made = await makeRepository();
  folder = made.folder;
  repository = made.tree;
  library = join(repository, 'packages/library');
  await mkdir(library, { recursive: true });
});

afterEach(() => rm(folder, { recursive: true }));

const push = (): void => {
  git(repository, 'add', '-A');
  git(repository, 'commit', '-m', 'Poses');
  git(repository, 'push', 'origin', 'main');
};

const recorded = async (): Promise<unknown> => JSON.parse(await readFile(join(library, 'revisions/index.json'), 'utf8'));

const hashes = (...poses: readonly PoseSpec[]): Promise<string[]> => Promise.all(poses.map((pose) => contentHash(pose)));

describe('npm run revisions:update', () => {
  it('records the library as it is while main has no versions', async () => {
    expect(await updateRevisions(library, [tree, boat])).toBe('versions of poses: 2, added 2, dropped 0');
    expect(await recorded()).toEqual({ boat: await hashes(boat), tree: await hashes(tree) });
    expect(await revisionProblems(library, [tree, boat])).toEqual([]);
  });

  it('keeps every version that is on main, the oldest first, and adds the one of now', async () => {
    await updateRevisions(library, [tree]);
    push();
    expect(await updateRevisions(library, [tallTree])).toBe('versions of poses: 2, added 1, dropped 0');
    expect(await recorded()).toEqual({ tree: await hashes(tree, tallTree) });
  });

  it('asks the main that was fetched, also when a branch of this tree is called origin/main', async () => {
    git(repository, 'commit', '--allow-empty', '-m', 'Before the poses');
    git(repository, 'branch', 'origin/main');
    await updateRevisions(library, [tree]);
    push();
    await updateRevisions(library, [tallTree]);
    expect(await recorded()).toEqual({ tree: await hashes(tree, tallTree) });
  });

  it('drops a version that never was on main, so a half-finished pose leaves no trace', async () => {
    await updateRevisions(library, [tree]);
    push();
    await updateRevisions(library, [version('Half a tree')]);
    expect(await updateRevisions(library, [tallTree])).toBe('versions of poses: 2, added 1, dropped 1');
    expect(await recorded()).toEqual({ tree: await hashes(tree, tallTree) });
    expect(await readdir(join(library, 'revisions'))).toHaveLength(3);
    expect(await revisionProblems(library, [tallTree])).toEqual([]);
  });

  it('changes nothing the second time, nor when a pose goes back to an earlier version', async () => {
    for (const pose of [tree, tallTree]) {
      await updateRevisions(library, [pose]);
      push();
    }
    for (const pose of [tallTree, tree]) {
      await updateRevisions(library, [pose]);
      expect(git(repository, 'status', '--porcelain')).toBe('');
    }
  });

  it('keeps the versions of a pose that has left the library', async () => {
    await updateRevisions(library, [tree]);
    push();
    await updateRevisions(library, [boat]);
    expect(await recorded()).toEqual({ boat: await hashes(boat), tree: await hashes(tree) });
  });

  it('starts again when the format has changed: what is on main in another one is not kept and not asked for', async () => {
    const text = `{"asanakit":${FORMAT_VERSION - 1},"id":"tree","kind":"pose","name":"Tree"}`;
    const hash: ContentHash = `sha256:${createHash('sha256').update(text).digest('hex')}`;
    await writeRevisions(library, [{ id: 'tree', hash, text }]);
    push();
    expect(await updateRevisions(library, [tree])).toBe('versions of poses: 1, added 1, dropped 1');
    expect(await recorded()).toEqual({ tree: await hashes(tree) });
    await updateRevisions(library, [tallTree]);
    expect(await recorded()).toEqual({ tree: await hashes(tallTree) });
    expect(await readdir(join(library, 'revisions'))).toHaveLength(2);
  });

  it.each([
    ['deleted', (path: string) => rm(path)],
    ['changed', (path: string) => writeFile(path, '{}')],
  ])('changes nothing when a version of main was %s here', async (_what, spoil) => {
    await updateRevisions(library, [tree]);
    push();
    const path = revisionPath(await contentHash(tree));
    await spoil(join(library, path));
    await expect(updateRevisions(library, [tallTree])).rejects.toThrow(`${path} is on origin/main, and here it is missing or changed`);
    expect(await recorded()).toEqual({ tree: await hashes(tree) });
  });

  it('changes nothing when nobody knows here what is on main', async () => {
    git(repository, 'update-ref', '-d', 'refs/remotes/origin/main');
    await expect(updateRevisions(library, [tree])).rejects.toThrow('origin/main is not known here: run `git fetch origin`');
    expect(await readdir(library)).toEqual([]);
  });
});
