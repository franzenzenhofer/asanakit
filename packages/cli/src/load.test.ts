import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { contentHash } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary, loadLibrary, loadPoseFile } from './load.js';

const PACKAGE = fileURLToPath(new URL('../', import.meta.url));

const TREE = 'asanakit: 4\nkind: pose\nid: tree\nname: Tree\n';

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
  await writeFile(nameless, 'asanakit: 4\nkind: pose\nid: nameless\n');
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

describe('loadLibrary of a folder', () => {
  test('names a document whose name does not say what it is, whatever its format', async () => {
    await writeFile(join(root, 'flow.yaml'), 'asanakit: 4\nkind: sheet\nid: flow\nname: Flow\n');
    await writeFile(join(root, 'deep', 'other.json'), '{\n  "kind": "pose",\n  "asanakit": 1\n}\n');
    const failure = await loadLibrary(root).catch((error: unknown) => error as Error);
    expect(failure).toBeInstanceOf(Error);
    for (const name of ['flow.yaml', 'deep/other.json']) expect((failure as Error).message).toContain(`${root}/${name}: a library is made of poses and sheets`);
  });

  test('passes over the YAML and JSON of other programs, in any encoding', async () => {
    await writeFile(join(root, 'package.json'), '{\n  "bin": {\n    "asanakit": "bin.js"\n  }\n}\n');
    await writeFile(join(root, 'config.yml'), Buffer.from('name: caf\xe9\n', 'latin1'));
    expect([...(await loadLibrary(root)).poses.keys()]).toEqual(['tree']);
  });

  test('names every file that is not UTF-8, with the place', async () => {
    const names = ['a.pose.yaml', 'b.sheet.yaml'];
    for (const name of names) await writeFile(join(root, name), Buffer.from('asanakit: 4\nname: caf\xe9\n', 'latin1'));
    const lines = names.map((name) => `\n  - ${root}/${name}: line 2, column 10: this character is not UTF-8; save the file again as UTF-8`);
    await expect(loadLibrary(root)).rejects.toThrow(`${root}: 2 problem(s)${lines.join('')}`);
  });

  test('goes through a link before it goes up, as the system does', async () => {
    await mkdir(join(root, 'elsewhere'));
    await symlink(join(root, 'deep', 'er'), join(root, 'elsewhere', 'link'));
    const library = await loadLibrary(`${root}/elsewhere/link/../er/`);
    expect([...library.poses.keys()]).toEqual(['tree']);
  });
});

describe('loadPoseFile', () => {
  test('refuses a file that is not UTF-8, with the place', async () => {
    const path = join(root, 'cafe.pose.yaml');
    await writeFile(path, Buffer.from('asanakit: 4\nkind: pose\nid: cafe\nname: Caf\xe9\n', 'latin1'));
    await expect(loadPoseFile(path)).rejects.toThrow('cafe.pose.yaml: 1 problem(s)\n  - line 4, column 10: this character is not UTF-8');
  });

  test('reads one pose', async () => {
    expect((await loadPoseFile(join(root, 'deep', 'er', 'tree.pose.yaml'))).name).toBe('Tree');
  });

  test('names the file and the field when the pose is broken', async () => {
    const [, nameless = ''] = await breakTwoFiles();
    await expect(loadPoseFile(nameless)).rejects.toThrow(/nameless\.pose\.yaml[^]*name/);
  });

  const variationOf = async (id: string, hash: string): Promise<string> => {
    const path = join(root, 'mine.pose.yaml');
    await writeFile(path, `asanakit: 4\nkind: pose\nid: mine\nname: Mine\nextends: { id: ${id}, hash: ${hash} }\n`);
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
