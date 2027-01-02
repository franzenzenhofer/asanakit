import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { contentHash, parseSheet, serializePose, solvePose, type PoseSpec, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from './load.js';
import { checkLibraryUsed, posesToLint, resolvePose, resolvePoses } from './resolve.js';

const BASE = bundledLibrary().poses.get('utthita-trikonasana') as PoseSpec;

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'resolve-'));
});

afterEach(() => rm(folder, { recursive: true }));

const variation = async (): Promise<string> => {
  const path = join(folder, 'soft-neck.pose.yaml');
  const base = `extends: { id: ${BASE.id}, hash: "${await contentHash(BASE)}" }`;
  await writeFile(path, `asanakit: 4\nkind: pose\nid: soft-neck\nname: Soft Neck\n${base}\nfigure: { joints: { neck: 5 } }\n`);
  return path;
};

test('a file with a variation comes out as a whole pose, with the base from the library', async () => {
  const pose = await resolvePose(await variation());
  expect(pose).not.toHaveProperty('extends');
  expect(pose.name).toBe('Soft Neck');
  expect(pose.figure.joints).toEqual({ ...BASE.figure.joints, neck: 5 });
});

/** A variation that changes nothing, so that its figure is the one of its base. */
const madeFrom = async (id: string, hash: string): Promise<string> => {
  const path = join(folder, 'mine.pose.yaml');
  await writeFile(path, `asanakit: 4\nkind: pose\nid: mine\nname: Mine\nextends: { id: ${id}, hash: "${hash}" }\n`);
  return path;
};

/** A library whose asana was drawn anew after the bundled one was published. */
const libraryWithNewer = async (pose: PoseSpec, lib: string): Promise<PoseSpec> => {
  const now = { ...pose, figure: { ...pose.figure, joints: { ...pose.figure.joints, neck: 20 } } };
  await writeFile(join(lib, `${pose.id}.pose.yaml`), serializePose(now));
  return now;
};

test('a variation of a base that was drawn anew keeps the published drawing it names, and says that there is a newer one', async () => {
  const then = bundledLibrary().poses.get('savasana') as PoseSpec;
  const mine = await madeFrom('savasana', await contentHash(then));
  const lib = await mkdtemp(join(tmpdir(), 'resolve-lib-'));
  const now = await libraryWithNewer(then, lib);
  const said = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  try {
    expect(solvePose(await resolvePose(mine, lib))).toEqual(solvePose(then));
    expect(said.mock.calls.join('')).toBe(
      `asanakit: mine.pose.yaml: its base "savasana" has a newer drawing. The pose is drawn as it was made; to take the new one, write its hash: ${await contentHash(now)}\n`,
    );
    said.mockClear();
    await resolvePose(await madeFrom('savasana', await contentHash(now)), lib);
    expect(said).not.toHaveBeenCalled();
  } finally {
    said.mockRestore();
    await rm(lib, { recursive: true });
  }
});

test('a variation of a version that nobody has is an error, and no other drawing takes its place', async () => {
  await expect(resolvePose(await madeFrom('savasana', `sha256:${'0'.repeat(64)}`))).rejects.toThrow('extends.hash (line 5): the base "savasana" has changed since this variation was made');
});

test('files and ids can be named together, and keep their order', async () => {
  const poses = await resolvePoses(['tadasana', await variation(), BASE.id]);
  expect(poses.map(({ id }) => id)).toEqual(['tadasana', 'soft-neck', BASE.id]);
});

test('a library beside a pose file that needs none is an error', async () => {
  const path = join(folder, 'still.pose.yaml');
  await writeFile(path, 'asanakit: 4\nkind: pose\nid: still\nname: Still\nfigure: { joints: { neck: 5 } }\n');
  await expect(resolvePoses([path], folder)).rejects.toThrow(`--lib: no effect on ${path}, because a pose file is read as it is`);
  expect((await resolvePoses([path])).map(({ id }) => id)).toEqual(['still']);
});

test('lint takes the poses that are named, and the whole library when none is', async () => {
  const named = await posesToLint([BASE.id]);
  expect(named.poses.map(({ id }) => id)).toEqual([BASE.id]);
  const { poses, library } = await posesToLint([]);
  expect(poses).toEqual([...library.poses.values()]);
  expect(poses.length).toBeGreaterThan(100);
});

test('--lib is a mistake beside a file that is read as it is, and beside a sheet that carries every pose whole', async () => {
  const path = join(folder, 'whole.pose.yaml');
  await writeFile(path, 'asanakit: 4\nkind: pose\nid: whole\nname: Whole\n');
  await expect(resolvePose(path, folder)).rejects.toThrow(`--lib: no effect on ${path}, because a pose file is read as it is`);
  const sheet = (pose: string): SheetSpec =>
    parseSheet(`{ asanakit: 4, kind: sheet, id: week, name: Week, sections: [{ name: All, steps: [{ pose: one }] }], poses: [${pose}] }`);
  const whole = sheet('{ id: one, name: One }');
  expect(() => checkLibraryUsed(whole, 'week.sheet.yaml')).not.toThrow();
  expect(() => checkLibraryUsed(whole, 'week.sheet.yaml', folder)).toThrow('--lib: no effect on week.sheet.yaml, because it carries every pose whole');
  for (const asks of [`{ id: one, hash: "sha256:${'0'.repeat(64)}" }`, '{ id: one, name: One, extends: { id: tadasana } }', '{ id: one, name: One, counterposes: [tadasana] }']) {
    expect(() => checkLibraryUsed(sheet(asks), 'week.sheet.yaml', folder)).not.toThrow();
  }
});
