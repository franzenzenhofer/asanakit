/**
 * Proves that the packages work for somebody who has only npm, not this repository.
 *
 *   npm run build && npm run check:packages
 *
 * It packs what npm would publish, looks at what is in the tarballs, installs them into an empty folder
 * outside the repository, and there uses the command line and the library. It publishes nothing. The other
 * packages they need come from npm, so it wants a network.
 */
import { execFile } from 'node:child_process';
import { copyFile, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { missingFiles, type PackedPackage, programFor } from './consumer-entries.js';

const REPO = fileURLToPath(new URL('../', import.meta.url));
const CONSUMER = fileURLToPath(new URL('./consumer.ts', import.meta.url));

/** Nothing else belongs into a tarball: no app, no test, no source map, no build info, no source. */
const SHIPPED =
  /^(package\.json|LICENSE|README\.md|dist\/.+(?<!\.test)\.(js|d\.ts)|poses\/.+\.yaml|revisions\/([0-9a-f]{64}\.pose|index)\.json|fonts\/(.+\.ttf|LICENSE\.md|README\.md)|licenses\/.+\.txt)$/;

/** The licences of what others made and we hand on: they allow it only together with their text. */
const LICENCES_OF_OTHERS: Readonly<Record<string, readonly string[]>> = {
  '@franzenzenhofer/asanakit-engine': ['fonts/LICENSE.md', 'licenses/perfect-freehand.txt'],
};

/** Without `skipLibCheck`: our types must be complete with what npm installs along, which `@types/three` is not. */
const COMPILER_OPTIONS = ['--strict', '--target', 'es2023', '--module', 'nodenext', '--types', 'node'];

interface Tarball {
  readonly name: string;
  readonly filename: string;
  readonly size: number;
  readonly unpackedSize: number;
  readonly files: readonly { readonly path: string }[];
}

type Run = (program: string, ...args: string[]) => Promise<string>;

/** Runs a program in the folder and gives its output; a failure shows everything it printed. */
const runIn =
  (cwd: string): Run =>
  async (program, ...args) => {
    try {
      return (await promisify(execFile)(program, args, { cwd, maxBuffer: 100_000_000 })).stdout;
    } catch (cause) {
      const { stdout, stderr } = cause as { stdout: string; stderr: string };
      throw new Error(`${program} ${args.join(' ')} failed:\n${stdout}${stderr}`, { cause });
    }
  };

const inKb = (bytes: number): string => `${(bytes / 1000).toFixed(0)} KB`;

/** Named one by one, because `--workspaces` would pack the apps too, and those are deployed, not published. */
const pack = async (folder: string): Promise<readonly Tarball[]> => {
  const names = await readdir(join(REPO, 'packages'));
  const published = names.flatMap((name) => ['-w', `packages/${name}`]);
  const listed = await runIn(REPO)('npm', 'pack', ...published, '--ignore-scripts', '--json', '--pack-destination', folder);
  const tarballs = JSON.parse(listed) as Tarball[];
  if (tarballs.length !== names.length) throw new Error(`npm packed ${tarballs.length} of ${names.length} packages`);
  return tarballs;
};

const packedPackages = async (tarballs: readonly Tarball[]): Promise<readonly PackedPackage[]> => {
  const folders = await readdir(join(REPO, 'packages'));
  const manifests = await Promise.all(folders.map(async (name) => JSON.parse(await readFile(join(REPO, 'packages', name, 'package.json'), 'utf8')) as Omit<PackedPackage, 'files'>));
  return manifests.map((manifest) => ({ ...manifest, files: tarballs.find(({ name }) => name === manifest.name)?.files.map(({ path }) => path) ?? [] }));
};

const checkEntries = (packages: readonly PackedPackage[]): void => {
  for (const packed of packages) {
    const missing = missingFiles(packed);
    if (missing.length > 0) throw new Error(`${packed.name} is not built whole, it would ship without ${missing.join(', ')}. Run: npm run build`);
  }
};

const checkContents = (tarballs: readonly Tarball[]): void => {
  for (const { name, files, size, unpackedSize } of tarballs) {
    console.log(`${name}: ${files.length} files, ${inKb(size)} packed, ${inKb(unpackedSize)} unpacked`);
    const strangers = files.filter(({ path }) => !SHIPPED.test(path)).map(({ path }) => path);
    if (strangers.length > 0) throw new Error(`${name} would ship files that nobody can use: ${strangers.join(', ')}`);
    const missing = (LICENCES_OF_OTHERS[name] ?? []).filter((licence) => !files.some(({ path }) => path === licence));
    if (missing.length > 0) throw new Error(`${name} would ship without the licences ${missing.join(', ')}`);
  }
};

const install = async (folder: string, tarballs: readonly Tarball[]): Promise<void> => {
  const { devDependencies } = JSON.parse(await readFile(join(REPO, 'package.json'), 'utf8')) as {
    devDependencies: Record<string, string>;
  };
  const tools = ['typescript', '@types/node'].map((name) => `${name}@${devDependencies[name]}`);
  await writeFile(join(folder, 'package.json'), '{ "private": true, "type": "module" }\n');
  const packages = tarballs.map(({ filename }) => `./${filename}`);
  await runIn(folder)('npm', 'install', '--no-audit', '--no-fund', ...packages, ...tools);
};

const assertStart = async (path: string, start: string): Promise<void> => {
  const text = await readFile(path, 'latin1');
  if (!text.startsWith(start)) throw new Error(`${path} does not start with ${JSON.stringify(start)}`);
};

const useCommandLine = async (folder: string): Promise<void> => {
  const asanakit = (...args: string[]): Promise<string> => runIn(folder)('node_modules/.bin/asanakit', ...args);
  const [lint] = await Promise.all([
    asanakit('lint'),
    asanakit('render', 'navasana', '-o', 'drawn.svg'),
    asanakit('render', 'navasana', '-o', 'drawn.png'),
    asanakit('render', 'navasana', '-o', 'drawn.pdf'),
    asanakit('render', 'navasana', '--settle', '-o', 'settled.svg'),
    asanakit('view', 'navasana', '-o', 'viewer.html'),
    asanakit('gltf', 'navasana', '-o', 'model.glb'),
  ]);
  console.log(`asanakit lint: ${lint.trim().split('\n').at(-1)}`);
  await assertStart(join(folder, 'drawn.svg'), '<svg');
  await assertStart(join(folder, 'drawn.png'), '\x89PNG');
  await assertStart(join(folder, 'drawn.pdf'), '%PDF-1.7');
  await assertStart(join(folder, 'model.glb'), 'glTF');
  const [drawn, settled, viewer] = await Promise.all(
    ['drawn.svg', 'settled.svg', 'viewer.html'].map((name) => readFile(join(folder, name), 'utf8')),
  );
  if (drawn === settled) throw new Error('--settle drew the pose as authored');
  if (viewer?.includes('/* asanakit viewer') !== true) throw new Error('The viewer page came without its script');
  console.log('asanakit render, render --settle, view, gltf: files written and checked');
};

/** One program for both proofs: the compiler finds the types, and what it writes is a plain script for Node. */
const useLibrary = async (folder: string): Promise<void> => {
  await copyFile(CONSUMER, join(folder, 'consumer.ts'));
  await runIn(folder)('node_modules/.bin/tsc', ...COMPILER_OPTIONS, 'consumer.ts');
  console.log(`import in TypeScript: types resolve\nimport in Node: ${await runIn(folder)('node', 'consumer.js')}`);
};

/** Every entry of every package, also those that `consumer.ts` has no use for. */
const importEverything = async (folder: string, packages: readonly PackedPackage[]): Promise<void> => {
  await writeFile(join(folder, 'everything.ts'), programFor(packages));
  await runIn(folder)('node_modules/.bin/tsc', ...COMPILER_OPTIONS, 'everything.ts');
  console.log(`every entry of every package: ${await runIn(folder)('node', 'everything.js')}`);
};

const checkPackages = async (folder: string): Promise<void> => {
  const tarballs = await pack(folder);
  const packages = await packedPackages(tarballs);
  checkContents(tarballs);
  checkEntries(packages);
  await install(folder, tarballs);
  await Promise.all([useCommandLine(folder), useLibrary(folder), importEverything(folder, packages)]);
};

const folder = await mkdtemp(join(tmpdir(), 'asanakit-packages-'));
try {
  await checkPackages(folder);
  console.log(`The packages work outside the repository (${performance.now().toFixed(0)} ms).`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await rm(folder, { recursive: true });
}
