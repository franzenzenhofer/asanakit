import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readViewerBundle } from '../../src/cli/viewer-bundle.js';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'viewer-bundle-'));
});

afterEach(() => rm(folder, { recursive: true }));

test('the bundle is found through the name of its package', async () => {
  expect(await readViewerBundle()).toMatch(/^\/\* asanakit viewer \d+\.\d+\.\d+ \*\//);
});

test('a package without its bundle is an error that says how to build it', async () => {
  const unbuilt = join(folder, 'node_modules/@franzenzenhofer/asanakit-three');
  await mkdir(unbuilt, { recursive: true });
  await cp('packages/three/package.json', join(unbuilt, 'package.json'));
  await expect(readViewerBundle(join(folder, 'cli.js'))).rejects.toThrow('npm run build -w packages/three');
});
