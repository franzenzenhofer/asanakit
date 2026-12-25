import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, test } from 'vitest';
import { MUSCLES } from '../../src/anatomy/muscles.js';
import { MUSCLE_IDS, PAPER_IDS, STYLE_IDS } from '../../src/model/vocabulary.js';
import { PAPERS } from '../../src/render/paper.js';
import { STYLES } from '../../src/render/styles.js';

const MODEL_FOLDER = fileURLToPath(new URL('../../src/model/', import.meta.url));

/** Every specifier a file names: `import`, `import type`, `export from` and `import()`. */
const importsOf = (file: string): string[] =>
  ts.preProcessFile(readFileSync(join(MODEL_FOLDER, file), 'utf8')).importedFiles.map((found) => found.fileName);

const isInsideTheFormat = (specifier: string): boolean =>
  !specifier.startsWith('.') || specifier.startsWith('./') || specifier.startsWith('../core/');

describe('the format', () => {
  test('imports no folder of the engine except core', () => {
    const imports = readdirSync(MODEL_FOLDER).flatMap((file) =>
      importsOf(file).map((specifier) => ({ file, specifier })),
    );
    expect(imports).toContainEqual({ file: 'schema.ts', specifier: '../core/types.js' });
    expect(imports.filter(({ specifier }) => !isInsideTheFormat(specifier))).toEqual([]);
  });
});

describe('the vocabulary', () => {
  test.each<{ kind: string; ids: readonly string[]; table: Record<string, { readonly id: string }> }>([
    { kind: 'style', ids: STYLE_IDS, table: STYLES },
    { kind: 'paper', ids: PAPER_IDS, table: PAPERS },
    { kind: 'muscle', ids: MUSCLE_IDS, table: MUSCLES },
  ])('every $kind id has one entry that carries the same id', ({ ids, table }) => {
    expect(Object.keys(table).sort()).toEqual([...ids].sort());
    for (const [key, entry] of Object.entries(table)) expect(entry.id).toBe(key);
  });
});
