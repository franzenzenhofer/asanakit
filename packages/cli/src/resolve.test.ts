import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { contentHash, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from './load.js';
import { resolvePose, resolvePoses } from './resolve.js';

const BASE = bundledLibrary().poses.get('utthita-trikonasana') as PoseSpec;

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'resolve-'));
});

afterEach(() => rm(folder, { recursive: true }));

const variation = async (): Promise<string> => {
  const path = join(folder, 'soft-neck.pose.yaml');
  const base = `extends: { id: ${BASE.id}, hash: "${await contentHash(BASE)}" }`;
  await writeFile(path, `asanakit: 3\nkind: pose\nid: soft-neck\nname: Soft Neck\n${base}\nfigure: { joints: { neck: 5 } }\n`);
  return path;
};

test('a file with a variation comes out as a whole pose, with the base from the library', async () => {
  const pose = await resolvePose(await variation());
  expect(pose).not.toHaveProperty('extends');
  expect(pose.name).toBe('Soft Neck');
  expect(pose.figure.joints).toEqual({ ...BASE.figure.joints, neck: 5 });
});

test('files and ids can be named together, and keep their order', async () => {
  const poses = await resolvePoses(['tadasana', await variation(), BASE.id]);
  expect(poses.map(({ id }) => id)).toEqual(['tadasana', 'soft-neck', BASE.id]);
});
