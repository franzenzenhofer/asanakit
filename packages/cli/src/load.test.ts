import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { contentHash } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary, loadLibrary, loadPoseFile } from './load.js';

const PACKAGE = fileURLToPath(new URL('../', import.meta.url));

const TREE = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'library-'));
  await mkdir(join(root, 'deep', 'er'), { recursive: true });
  await writeFile(join(root, 'deep', 'er', 'tree.pose.yaml'), TREE);
  await writeFile(join(root, 'README.md'), 'Not a pose.');
});

afterEach(() => rm(root, { recursive: true }));

const breakTwoFiles = async (): Promise<readonly string[]> => {
  const duplicate = join(root, 'tree.pose.yaml');
  const nameless = join(root, 'nameless.pose.yaml');
  await writeFile(duplicate, TREE);
  await writeFile(nameless, 'asanakit: 3\nkind: pose\nid: nameless\n');
  return [duplicate, nameless];
};

describe('loadLibrary', () => {
  test('finds pose files in every folder below the root and passes over other files', async () => {
    const library = await loadLibrary(root);
    expect([...library.poses.keys()]).toEqual(['tree']);
  });

  test('refuses a broken library and names every broken file', async () => {
    const broken = await breakTwoFiles();
    const error = await loadLibrary(root).then(
      () => new Error('loaded'),
      (reason: unknown) => reason as Error,
    );
    expect(error.message).toContain('2 problem(s)');
    for (const path of broken) expect(error.message).toContain(path);
  });
});

describe('loadPoseFile', () => {
  test('reads one pose', async () => {
    expect((await loadPoseFile(join(root, 'deep', 'er', 'tree.pose.yaml'))).name).toBe('Tree');
  });

  test('names the file and the field when the pose is broken', async () => {
    const [, nameless = ''] = await breakTwoFiles();
    await expect(loadPoseFile(nameless)).rejects.toThrow(/nameless\.pose\.yaml[^]*name/);
  });

  const variationOf = async (id: string, hash: string): Promise<string> => {
    const path = join(root, 'mine.pose.yaml');
    await writeFile(path, `asanakit: 3\nkind: pose\nid: mine\nname: Mine\nextends: { id: ${id}, hash: ${hash} }\n`);
    return path;
  };

  test('finds the base of a variation in the library given, or else in the bundled one', async () => {
    const own = await loadLibrary(root);
    const tree = own.poses.get('tree');
    const dog = bundledLibrary().poses.get('adho-mukha-svanasana');
    if (tree === undefined || dog === undefined) throw new Error('a base is missing');
    expect(await loadPoseFile(await variationOf('tree', await contentHash(tree)), own)).toEqual({ ...tree, id: 'mine', name: 'Mine' });
    expect((await loadPoseFile(await variationOf(dog.id, await contentHash(dog)))).figure).toEqual(dog.figure);
  });

  test('refuses a variation whose base has changed, and so does a library', async () => {
    const own = await loadLibrary(root);
    const path = await variationOf('tree', `sha256:${'0'.repeat(64)}`);
    await expect(loadPoseFile(path, own)).rejects.toThrow(/^mine\.pose\.yaml: 1 problem\(s\)\n {2}- extends\.hash \(line 5\): the base "tree" has changed/);
    await expect(loadLibrary(root)).rejects.toThrow('the base "tree" has changed');
  });
});

test('the command line stops on a broken library', async () => {
  const broken = await breakTwoFiles();
  // Without its cache tsx leaves nothing in the temp folder, which the suite checks at the end.
  const env = { ...process.env, TSX_DISABLE_CACHE: '1' };
  const command = ['--conditions=asanakit-source', '--import', 'tsx', 'src/bin.ts', 'list', '--lib', root];
  const run = promisify(execFile)(process.execPath, command, { cwd: PACKAGE, env });
  const failure = await run.then(
    () => ({ code: 0, stdout: '', stderr: '' }),
    (reason: unknown) => reason as { code: number; stdout: string; stderr: string },
  );
  expect(failure.code).toBe(1);
  expect(failure.stdout).toBe('');
  for (const path of broken) expect(failure.stderr).toContain(path);
});
