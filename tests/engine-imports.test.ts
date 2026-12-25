import { readdirSync, readFileSync, statSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, test } from 'vitest';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

const ENGINE = ['core', 'model', 'anatomy', 'props', 'render', 'standards', 'library', 'solve.ts'];

/** Native code, WASM, or a package that only an output needs. */
const FORBIDDEN_PACKAGES = ['@resvg/resvg-js', 'svgo', 'three', '@dimforge/rapier3d-compat'];

interface Import {
  readonly file: string;
  readonly specifier: string;
}

/** A path in `src` as its TypeScript files: a file is itself, a folder is everything below it. */
const filesUnder = (path: string): string[] => {
  const full = join(SRC, path);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => join(full, file));
};

/** Every specifier a file names: `import`, `import type`, `export from` and `import()`. */
const specifiersOf = (file: string): string[] =>
  ts.preProcessFile(readFileSync(file, 'utf8')).importedFiles.map((found) => found.fileName);

/** Every import that the given files reach, directly or through other files of the repo. */
const importsReachedFrom = (paths: readonly string[]): Import[] => {
  const queue = paths.flatMap(filesUnder);
  const seen = new Set(queue);
  const imports: Import[] = [];
  for (const file of queue) {
    for (const specifier of specifiersOf(file)) {
      imports.push({ file: relative(SRC, file), specifier });
      if (!specifier.startsWith('.')) continue;
      const target = resolve(file, '..', specifier.replace(/\.js$/, '.ts'));
      if (seen.has(target)) continue;
      seen.add(target);
      queue.push(target);
    }
  }
  return imports;
};

const isForbidden = ({ specifier }: Import): boolean =>
  isBuiltin(specifier) || FORBIDDEN_PACKAGES.some((name) => specifier === name || specifier.startsWith(`${name}/`));

describe('the engine', () => {
  test('reaches no Node built-in, native module, WASM or three', () => {
    expect(importsReachedFrom(ENGINE).filter(isForbidden)).toEqual([]);
  });

  // Proves that the search above sees what it looks for, also through another file.
  test('is told apart from the Node code of the CLI', () => {
    const reached = importsReachedFrom(['cli/resolve.ts', 'cli/raster.ts']).filter(isForbidden);
    expect(reached).toContainEqual({ file: 'cli/load.ts', specifier: 'node:fs/promises' });
    expect(reached).toContainEqual({ file: 'cli/raster.ts', specifier: '@resvg/resvg-js' });
    expect(reached).toContainEqual({ file: 'cli/raster.ts', specifier: 'svgo' });
  });
});
