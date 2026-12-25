import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { describe, expect, test } from 'vitest';
import { files } from '@franzenzenhofer/asanakit-library';
import { bundledLibrary } from '../../src/cli/load.js';

const LIBRARY = '@franzenzenhofer/asanakit-library';

interface Manifest {
  readonly files: string[];
  readonly bin: Record<string, string>;
  readonly dependencies: Record<string, string>;
}

const pkg = JSON.parse(await readFile('package.json', 'utf8')) as Manifest;

const packedFiles = (): string[] => {
  const command = ['pack', '--dry-run', '--json', '--ignore-scripts', '-w', 'packages/library'];
  // Without its compile cache npm leaves nothing in the temp folder, which the suite checks at the end.
  const env = { ...process.env, NODE_DISABLE_COMPILE_CACHE: '1' };
  const [tarball] = JSON.parse(execFileSync('npm', command, { encoding: 'utf8', env })) as { files: { path: string }[] }[];
  return tarball?.files.map(({ path }) => path) ?? [];
};

describe('published package', () => {
  test('needs the pose library, or every installed user gets none', () => {
    expect(Object.keys(pkg.dependencies)).toContain(LIBRARY);
  });

  test('ships the compiled CLI the bin entry points at', () => {
    expect(pkg.files.some((f) => pkg.bin.asanakit?.startsWith(f))).toBe(true);
  });
});

describe('the library package', () => {
  test('has poses and sequences in it', () => {
    const lib = bundledLibrary();
    expect(lib.poses.size).toBeGreaterThan(40);
    expect(lib.sequences.has('ashtanga-primary')).toBe(true);
  });

  test('ships every pose file', () => {
    const shipped = packedFiles().filter((path) => path.startsWith('poses/'));
    expect(shipped.sort()).toEqual(files.map(({ path }) => `poses/${path}`));
  });

  test('gives out every file under the path the list names', async () => {
    const { resolve } = createRequire(import.meta.url);
    for (const { path, text } of files) {
      expect(await readFile(resolve(`${LIBRARY}/poses/${path}`), 'utf8'), path).toBe(text);
    }
  });
});
