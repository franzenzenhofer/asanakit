import { describe, expect, test } from 'vitest';
import { MUSCLES } from '../../src/anatomy/muscles.js';
import { MUSCLE_IDS, PAPER_IDS, STYLE_IDS } from '../../src/model/vocabulary.js';
import { PAPERS } from '../../src/render/paper.js';
import { STYLES } from '../../src/render/styles.js';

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
