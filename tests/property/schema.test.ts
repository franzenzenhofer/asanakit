import { DOCUMENT_KINDS, FormatError, jsonSchema, parseDocument, type DocumentKind, type ProblemCode } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { checkerOf } from './json-schema.js';
import { law } from './law.js';
import { rightDocuments, wrongDocuments } from './wrong-documents.js';

/*
 * The schemas and the reader say the same about a document. Whoever writes files with the help of a schema must not learn only
 * from asanakit that they are wrong.
 */

/** What the reader finds and no JSON Schema can say: the list in section 14 of the spec. The rest of it is about the text of a file. */
const BEYOND_A_SCHEMA: ReadonlySet<ProblemCode> = new Set<ProblemCode>(['pose-twice', 'pose-not-in-sheet', 'item-twice']);

const CHECKERS = new Map(DOCUMENT_KINDS.map((kind) => [kind, checkerOf(jsonSchema(kind))]));

const isRightBySchema = (kind: DocumentKind, document: unknown): boolean => CHECKERS.get(kind)?.(document) === true;

const codesOf = (kind: DocumentKind, document: unknown): ProblemCode[] => {
  try {
    parseDocument(JSON.stringify(document), 'a file', [kind]);
  } catch (error) {
    if (error instanceof FormatError) return error.problems.map(({ code }) => code);
    throw error;
  }
  return [];
};

const expectOneAnswer = (kind: DocumentKind, document: unknown): void => {
  const codes = codesOf(kind, document);
  const found = codes.filter((code) => !BEYOND_A_SCHEMA.has(code));
  expect(isRightBySchema(kind, document), `${codes.join(', ')}: ${JSON.stringify(document)}`).toBe(found.length === 0);
};

const POSE = { asanakit: 4, kind: 'pose', id: 'p', name: 'P' };
const VARIATION = { ...POSE, extends: { id: 'q' } };
const SHEET = { asanakit: 4, kind: 'sheet', id: 's', name: 'S', poses: [{ id: 'p' }] };
const HASH = `sha256:${'0'.repeat(64)}`;

const claim = (entry: object): object => ({ ...POSE, expect: [entry] });
const figure = (fields: object): object => ({ ...POSE, figure: fields });
const step = (fields: object): object => ({ ...SHEET, sections: [{ name: 'A', steps: [{ pose: 'p', ...fields }] }] });
const aimed = (elevation: number, azimuth: number): object => figure({ aim: { neck: { elevation, azimuth } } });

/** Every rule between two values, on both sides of its border. */
const CASES: readonly (readonly [string, DocumentKind, object, ProblemCode | undefined])[] = [
  ['a count and seconds', 'sheet', step({ count: 1, seconds: 1 }), 'count-and-seconds'],
  ['seconds alone', 'sheet', step({ seconds: 1 }), undefined],
  ['a review without its date', 'pose', { ...POSE, review: { status: 'reviewed', reference: 'R' } }, 'missing'],
  ['a review without its reference', 'pose', { ...POSE, review: { status: 'reviewed', date: '2026-12-25' } }, 'missing'],
  ['a draft without both', 'pose', { ...POSE, review: { status: 'draft' } }, undefined],
  ['a joint that bends both ways', 'pose', figure({ joints: { neck: { flex: 1, extend: 1 } } }), 'axis-twice'],
  ['a joint that turns by two names', 'pose', figure({ joints: { neck: { externalRotation: 1, internalRotation: 1 } } }), 'axis-twice'],
  ['a bone in both maps', 'pose', figure({ joints: { neck: 1 }, aim: { neck: { elevation: 0 } } }), 'joint-and-aim'],
  ['two bones in two maps', 'pose', figure({ joints: { head: 1 }, aim: { neck: { elevation: 0 } } }), undefined],
  ['a bone in both maps of a variation', 'pose', { ...VARIATION, figure: { joints: { neck: 1 }, aim: { neck: { elevation: 0 } } } }, 'joint-and-aim'],
  ['a bone that a variation takes away from one map', 'pose', { ...VARIATION, figure: { joints: { neck: 1 }, aim: { neck: null } } }, undefined],
  ['a variation that takes a whole map away', 'pose', { ...VARIATION, figure: { joints: null, aim: { neck: { elevation: 0 } } } }, undefined],
  ['an azimuth straight up', 'pose', aimed(89.9999995, 30), 'azimuth-at-pole'],
  ['an azimuth straight down', 'pose', aimed(-90, 30), 'azimuth-at-pole'],
  ['an azimuth beside it', 'pose', aimed(89.99999949999999, 30), undefined],
  ['straight up without one', 'pose', aimed(90, 0), undefined],
  ['a muscle on both sides and on one', 'pose', { ...POSE, muscles: { engaged: ['quadriceps', 'gluteus', 'quadricepsL'] } }, 'muscle-twice'],
  ['a muscle on each side by itself', 'pose', { ...VARIATION, muscles: { stretched: ['quadricepsR', 'quadricepsL'] } }, 'muscle-twice'],
  ['the same muscle two times', 'pose', { ...POSE, muscles: { stretched: ['rectusAbdominis', 'rectusAbdominis'] } }, 'muscle-twice'],
  ['a muscle that works on one side and is stretched on the other', 'pose', { ...POSE, muscles: { engaged: ['quadricepsL'], stretched: ['quadricepsR'] } }, undefined],
  ['a side of the muscle in the middle', 'pose', { ...POSE, muscles: { engaged: ['rectusAbdominisL'] } }, 'unknown-word'],
  ['a claim without a relation', 'pose', claim({ within: 1 }), 'not-one-relation'],
  ['a claim with two relations', 'pose', claim({ touch: ['toeL', 'toeR'], twist: 30, within: 1 }), 'not-one-relation'],
  ['a claim with the limit of another', 'pose', claim({ onFloor: 'toeL', atLeast: 1 }), 'limit-of-another'],
  ['a claim that needs a limit', 'pose', claim({ apart: ['toeL', 'toeR'] }), 'missing'],
  ['a bend of half a degree', 'pose', claim({ straight: 'kneeL', within: 0.5 }), 'out-of-range'],
  ['a claim about one landmark twice', 'pose', claim({ level: ['toeL', 'toeL'] }), 'landmark-twice'],
  ['a twist that is written as zero', 'pose', claim({ twist: -5e-7 }), 'twist-of-zero'],
  ['the smallest twist', 'pose', claim({ twist: 5.000000000000001e-7 }), undefined],
  ['a character no picture can hold', 'pose', { ...POSE, name: 'a\u0000b' }, 'character-forbidden'],
  ['a face with a skin and a line break', 'pose', { ...POSE, name: '🧘🏽\n' }, undefined],
  ['a day that does not exist', 'pose', { ...POSE, updated: '2026-02-29' }, 'not-a-date'],
  ['an own key with anything in it', 'pose', { ...POSE, 'x-own': ['\u0000', null] }, undefined],
  ['a list of a backup', 'backup', { asanakit: 4, kind: 'backup', date: '2026-12-25', items: [{ kind: 'pose', id: 'p' }] }, 'missing'],
];

describe('the reader and the schema agree about', () => {
  it.each(CASES)('%s', (_what, kind, document, code) => {
    expect(codesOf(kind, document)).toEqual(code === undefined ? [] : [code]);
    expect(isRightBySchema(kind, document)).toBe(code === undefined);
  });
});

it('only the reader knows whether two things of a list are one, and whether a step names an entry', () => {
  const item = { kind: 'pose', id: 'p' };
  const documents: readonly (readonly [DocumentKind, object])[] = [
    ['sheet', { ...SHEET, poses: [{ id: 'p' }, { id: 'p', hash: HASH }] }], ['sheet', step({ pose: 'q' })],
    ['collection', { asanakit: 4, kind: 'collection', id: 'c', name: 'C', items: [item, { ...item, hash: HASH }] }],
  ];
  expect(new Set(documents.flatMap(([kind, document]) => codesOf(kind, document)))).toEqual(BEYOND_A_SCHEMA);
  for (const [kind, document] of documents) expect(isRightBySchema(kind, document)).toBe(true);
});

law('the schema takes what the reader takes', rightDocuments, ({ kind, document }) => {
  expect(codesOf(kind, document)).toEqual([]);
  expectOneAnswer(kind, document);
});

law('the schema and the reader give one answer about a document with a wrong value in it', wrongDocuments, ({ kind, document }) => expectOneAnswer(kind, document));
