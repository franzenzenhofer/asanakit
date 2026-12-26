import { describe, expect, it } from 'vitest';
import { completePose, DOCUMENT_KINDS, FormatError, jsonSchema, parseDocument, parsePose, serializePose, type Problem } from './index.js';

const POSE = { asanakit: 3, kind: 'pose', id: 'tree', name: 'Tree' } as const;

const problemsOf = (work: () => unknown): readonly Problem[] => {
  try {
    work();
  } catch (error) {
    if (error instanceof FormatError) return error.problems;
    throw error;
  }
  return [];
};

/** Production 2 of XML 1.0, https://www.w3.org/TR/xml/#charsets, for every UTF-16 unit that is a character alone. */
const isXmlCharacter = (unit: number): boolean =>
  unit === 0x9 || unit === 0xa || unit === 0xd || (unit >= 0x20 && unit <= 0xd7ff) || (unit >= 0xe000 && unit <= 0xfffd);

describe('a character that no picture can hold', () => {
  it('is refused in a text, with the place and the character', () => {
    expect(problemsOf(() => parsePose('asanakit: 3\nkind: pose\nid: tree\nname: "A\\0B"\ncues: [Breathe, "a\\u000bb"]\n'))).toMatchObject([
      { code: 'character-forbidden', path: ['name'], line: 4, character: 'U+0000', message: 'name (line 4): this text holds the character U+0000, which nobody can see and no picture can hold; take it out' },
      { code: 'character-forbidden', path: ['cues', 1], line: 5, character: 'U+000B' },
    ]);
    expect(problemsOf(() => completePose({ ...POSE, name: '\uffff' }))).toMatchObject([{ code: 'character-forbidden', character: 'U+FFFF' }]);
  });

  it('is exactly one that XML does not know', () => {
    const units = Array.from({ length: 0x10000 }, (_, unit) => unit).filter((unit) => unit < 0xd800 || unit > 0xdfff);
    const [good, bad] = [units.filter(isXmlCharacter), units.filter((unit) => !isXmlCharacter(unit))];
    expect(problemsOf(() => completePose({ ...POSE, name: `${String.fromCharCode(...good.slice(0, 30_000))}🧘🏽` }))).toEqual([]);
    expect(problemsOf(() => completePose({ ...POSE, name: String.fromCharCode(...good.slice(30_000)) }))).toEqual([]);
    expect(bad).toHaveLength(31);
    for (const unit of bad) expect(problemsOf(() => completePose({ ...POSE, name: `a${String.fromCharCode(unit)}` }))).toHaveLength(1);
  });

  it('may stand under a key of another program, which nobody reads or draws', () => {
    const pose = parsePose(JSON.stringify({ ...POSE, 'x-raw': 'a\u0000b', 'x-\u0007': 1 }));
    expect(pose).toMatchObject({ 'x-raw': 'a\u0000b', 'x-\u0007': 1 });
    expect(parsePose(serializePose(pose))).toEqual(pose);
  });
});

/** Every text of a JSON Schema that says nothing about what may stand in it. */
const openTexts = (node: unknown, path: string): string[] => {
  if (typeof node !== 'object' || node === null) return [];
  const { type, pattern, enum: words } = node as { readonly type?: unknown; readonly pattern?: unknown; readonly enum?: unknown };
  const own = type === 'string' && pattern === undefined && words === undefined && !('const' in node) ? [path] : [];
  return [...own, ...Object.entries(node).flatMap(([key, value]) => openTexts(value, `${path}.${key}`))];
};

it.each(DOCUMENT_KINDS)('every text of a %s has the rule, a new one too', (kind) => expect(openTexts(jsonSchema(kind), kind)).toEqual([]));

it('the rule holds in every kind of document', () => {
  const texts = [
    { asanakit: 3, kind: 'sheet', id: 's', name: 'S', sections: [{ name: 'A', steps: [{ pose: 'tree', note: 'a\u0000b' }] }], poses: [POSE] },
    { asanakit: 3, kind: 'collection', id: 'c', name: 'a\u0000b' },
    { ...POSE, extends: { id: 'q' }, description: 'a\u0000b' },
  ];
  for (const text of texts) expect(problemsOf(() => parseDocument(JSON.stringify(text), 'a file'))).toMatchObject([{ code: 'character-forbidden' }]);
});
