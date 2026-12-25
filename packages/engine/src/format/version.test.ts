import { describe, expect, it } from 'vitest';
import {
  FormatError, jsonSchema, parseAuthoredPose, parseAuthoredSheet, parseDocument, parsePose, parseSequence, parseSheet,
  serializePose, serializeSheet,
} from './index.js';

const POSE = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n';
const SHEET = 'asanakit: 3\nkind: sheet\nid: monday\nname: Monday\n';
const SEQUENCE = 'asanakit: 3\nkind: sequence\nid: flow\nname: Flow\n';

const problemsOf = (text: string, parse: (text: string, name: string) => unknown = parseDocument): readonly string[] => {
  try {
    parse(text, 'a file');
  } catch (error) {
    if (error instanceof FormatError && error.file === 'a file') return error.problems;
    throw error;
  }
  return [];
};

describe('parseDocument', () => {
  it('reads every kind of document and says which one it is', () => {
    expect([POSE, SHEET, SEQUENCE].map((text) => parseDocument(text, 'a file').kind)).toEqual(['pose', 'sheet', 'sequence']);
    expect(parseDocument(POSE, 'a file')).toEqual(parsePose(POSE));
    expect(parseDocument(SHEET, 'a file')).toEqual(parseSheet(SHEET));
    expect(parseDocument(SEQUENCE, 'a file')).toEqual(parseSequence(SEQUENCE));
  });

  it('reads JSON, too', () => {
    expect(parseDocument(JSON.stringify(parsePose(POSE)), 'a file')).toEqual(parsePose(POSE));
  });

  it('lists everything that is wrong for the kind the document has', () => {
    expect(problemsOf(`${SHEET}drishti: x\ncolumns: 9\n`).map((problem) => problem.split(':')[0])).toEqual(['columns', 'drishti']);
  });
});

describe('the format version', () => {
  const OTHER = 'asanakit: this file is format 2, this asanakit reads format 3';

  it.each([
    ['a document that is right otherwise', 'asanakit: 2\nid: tree\nname: Tree\n'],
    ['one with every other mistake', 'asanakit: 2\nkind: poem\nid: 7\nid: 8\nconact: [&a .nan, *a]\n<<: {}\n'],
    ['text that breaks off', 'asanakit: 2\nid: [\nname: Tree\n'],
    ['the first of several documents', `asanakit: 2\n---\n${POSE}`],
    ['JSON', '{"id":"tree","asanakit":2}'],
  ])('is the only problem of %s', (_what, text) => {
    for (const parse of [parseDocument, parsePose, parseSheet, parseSequence]) expect(problemsOf(text, parse)).toEqual([OTHER]);
  });

  it.each([
    ['asanakit: 4', '4'], ['asanakit: 3.5', '3.5'], ['asanakit: "3"', '"3"'], ['asanakit: [3]', '[3]'], ['asanakit: .nan', 'NaN'],
  ])('must be the number 3: %s', (line, found) => {
    expect(problemsOf(`${line}\nid: tree\n`)).toEqual([`asanakit: this file is format ${found}, this asanakit reads format 3`]);
  });

  it.each(['id: tree\n', 'asanakit:\nid: tree\n'])('must be there: %j', (text) => {
    expect(problemsOf(text)).toEqual(['asanakit: this file does not say which format it is; this asanakit reads format 3']);
  });

  it('is in the address of the published schema', () => {
    expect(jsonSchema('pose').$id).toMatch(/pose-v3\.json$/);
  });
});

describe('the kind', () => {
  const ALLOWED = 'allowed: pose, sheet, sequence';

  it.each([
    ['', 'kind is missing'], ['kind: poem\n', 'unknown kind "poem"'], ['kind: [pose]\n', 'unknown kind ["pose"]'],
    ['kind: toString\n', 'unknown kind "toString"'], ['kind: collection\n', 'unknown kind "collection"'],
  ])('must be one this asanakit reads: %j', (line, problem) => {
    const text = `asanakit: 3\n${line}id: tree\ncolour: red\n`;
    for (const parse of [parseDocument, parsePose]) expect(problemsOf(text, parse)).toEqual([`kind: ${problem}; ${ALLOWED}`]);
  });

  it('must be the one that is asked for, and nothing else is said about the wrong document', () => {
    expect(problemsOf(`${SHEET}columns: 9\n`, parsePose)).toEqual(['kind: this is a sheet, and a pose is needed here']);
    expect(problemsOf(POSE, parseAuthoredSheet)).toEqual(['kind: this is a pose, and a sheet is needed here']);
  });
});

describe('a pose inside a sheet', () => {
  const sheetWith = (pose: string): string => `${SHEET}poses:\n  - { ${pose} }\n`;

  it('may leave out version and kind, and is a whole pose when it is taken out', () => {
    const [pose] = parseSheet(sheetWith('id: tree, name: Tree')).poses;
    expect(pose).toEqual(parsePose(POSE));
    expect(pose === undefined ? '' : serializePose(pose)).toBe(POSE);
  });

  it('is written without them, whether it was given with or without', () => {
    const [short, long] = ['id: tree, name: Tree', 'asanakit: 3, kind: pose, id: tree, name: Tree'].map((pose) => sheetWith(pose));
    expect(parseAuthoredSheet(long ?? '')).toEqual(parseAuthoredSheet(short ?? ''));
    expect(serializeSheet(parseSheet(long ?? ''))).toBe(`${SHEET}poses:\n  - id: tree\n    name: Tree\n`);
  });

  it('must not claim to be something else', () => {
    expect(problemsOf(sheetWith('asanakit: 2, id: tree, name: Tree')))
      .toEqual(['poses.0.asanakit: this pose is format 2, this asanakit reads format 3']);
    expect(problemsOf(sheetWith('kind: sheet, id: tree, name: Tree'))).toEqual(['poses.0.kind: this must be "pose"']);
  });

  it('is the only one that may: a pose on its own is written with both', () => {
    expect(serializePose(parseAuthoredPose(POSE))).toBe(POSE);
  });
});
