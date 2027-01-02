import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { files } from '@franzenzenhofer/asanakit-library';
import { bundledLibrary } from './load.js';

// What the built tarballs hold and whether they work once installed is the job of `npm run check:packages`.

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const LIBRARY = '@franzenzenhofer/asanakit-library';

interface Manifest {
  readonly name: string;
  readonly version: string;
  readonly private?: boolean;
  readonly files: string[];
  readonly bin?: Record<string, string>;
  readonly dependencies?: Record<string, string>;
  readonly engines: { readonly node: string };
  readonly scripts: { readonly build: string };
}

const read = (path: string): string => readFileSync(`${REPO}${path}`, 'utf8');

const folders = readdirSync(`${REPO}packages`);
const manifests = folders.map((folder) => JSON.parse(read(`packages/${folder}/package.json`)) as Manifest);
const cli = manifests.find(({ name }) => name === '@franzenzenhofer/asanakit');
const others = manifests.filter((manifest) => manifest !== cli);

const packedFiles = (): string[] => {
  const command = ['pack', '--dry-run', '--json', '--ignore-scripts', '-w', 'packages/library'];
  // Without its compile cache npm leaves nothing in the temp folder, which the suite checks at the end.
  const env = { ...process.env, NODE_DISABLE_COMPILE_CACHE: '1' };
  const [tarball] = JSON.parse(execFileSync('npm', command, { cwd: REPO, encoding: 'utf8', env })) as {
    files: { path: string }[];
  }[];
  return tarball?.files.map(({ path }) => path) ?? [];
};

describe('the published package', () => {
  test('brings every other package in its own version, so one install gives everything', () => {
    const ours = Object.entries(cli?.dependencies ?? {}).filter(([name]) => name.startsWith('@franzenzenhofer/'));
    expect(Object.fromEntries(ours)).toEqual(Object.fromEntries(others.map(({ name }) => [name, cli?.version])));
    expect(others.map(({ version }) => version)).toEqual(others.map(() => cli?.version));
  });

  test('ships the compiled CLI the bin entry points at', () => {
    expect(cli?.files.some((f) => cli.bin?.['asanakit']?.startsWith(`${f}/`))).toBe(true);
  });

  test('can be installed from npm: no package it needs is private', () => {
    expect(manifests.filter((manifest) => manifest.private === true)).toEqual([]);
  });

  test('needs the same Node in every package, and that one runs the tests on GitHub', () => {
    const [node = ''] = new Set(manifests.map(({ engines }) => engines.node));
    const needing = ['package.json', 'apps/studio/package.json'].map((path) => JSON.parse(read(path)) as Manifest);
    expect([...manifests, ...needing].map(({ engines }) => engines.node)).toEqual([...manifests, ...needing].map(() => node));
    const onGitHub = [...read('.github/workflows/ci.yml').matchAll(/node-version: (.+)/g)].map(([, version]) => version);
    expect([...new Set(onGitHub)]).toEqual([node.replace('>=', '')]);
  });

  test.each(['', ...folders.map((folder) => `packages/${folder}/`)])('%sREADME.md names the oldest Node that works', (folder) => {
    const [major, minor] = (manifests[0]?.engines.node ?? '').replace('>=', '').split('.');
    expect(read(`${folder}README.md`)).toMatch(new RegExp(`(Node\\.js\\S*|version) ${major}\\.${minor} or later`));
  });

  // `tsc -b` compiles the packages a package uses as well, but does nothing else of their builds.
  test('is built whole by its own build: where a package it uses needs more than the compiler, by the one of the repository', () => {
    const plain = 'tsc -b tsconfig.build.json';
    const special = manifests.filter(({ scripts }) => scripts.build !== plain).map(({ name }) => name);
    const using = manifests.filter(({ dependencies = {} }) => special.some((name) => name in dependencies));
    expect(using.map(({ name, scripts }) => [name, scripts.build])).toEqual([['@franzenzenhofer/asanakit', 'npm run -s build --prefix ../..']]);
  });

  test.each(folders)('packages/%s carries the licence of the repository', (folder) => {
    expect(read(`packages/${folder}/LICENSE`)).toBe(read('LICENSE'));
  });
});

describe('the library package', () => {
  test('has poses and sheets in it', () => {
    const lib = bundledLibrary();
    expect(lib.poses.size).toBeGreaterThan(40);
    expect(lib.sheets.has('ashtanga-primary')).toBe(true);
  });

  test('ships every pose file and nothing else beside them', () => {
    const shipped = packedFiles().filter((path) => path.startsWith('poses/'));
    expect(shipped.sort()).toEqual(files.map(({ path }) => `poses/${path}`).sort());
  });

  test('gives out every file under the path the list names', async () => {
    const { resolve } = createRequire(import.meta.url);
    for (const { path, text } of files) {
      expect(await readFile(resolve(`${LIBRARY}/poses/${path}`), 'utf8'), path).toBe(text);
    }
  });
});
