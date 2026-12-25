import { expect, test } from 'vitest';
import { DOCUMENT_KINDS, jsonSchema } from '@franzenzenhofer/asanakit-engine';
import { vocabulary } from './vocabulary.js';

/** Every list of words in a JSON Schema, wherever it stands. */
const enumsIn = (node: unknown): unknown[][] => {
  if (typeof node !== 'object' || node === null) return [];
  const own = 'enum' in node && Array.isArray(node.enum) ? [node.enum as unknown[]] : [];
  return [...own, ...Object.values(node).flatMap(enumsIn)];
};

test('vocab has the breaths, sides, gazes and orientations that the schema allows', () => {
  const allowed = DOCUMENT_KINDS.flatMap((kind) => enumsIn(jsonSchema(kind)));
  for (const words of [vocabulary.breaths, vocabulary.sides, vocabulary.orientations, vocabulary.drishtis.map(({ id }) => id)]) {
    expect(allowed).toContainEqual([...words]);
  }
});

test('vocab says in plain words where a gaze goes, and how large a paper is', () => {
  expect(vocabulary.drishtis).toContainEqual({ id: 'bhrumadhya', label: 'between the eyebrows' });
  expect(vocabulary.papers).toContainEqual({ id: 'letter', widthMm: 215.9, heightMm: 279.4 });
});
