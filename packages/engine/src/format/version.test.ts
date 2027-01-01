import { describe, expect, it } from 'vitest';
import {
  FormatError, jsonSchema, parseAuthoredPose, parseAuthoredSheet, parseDocument, parsePose, parseSheet,
  serializePose, serializeSheet, type PoseSpec,
} from './index.js';

const POSE = 'asanakit: 4\nkind: pose\nid: tree\nname: Tree\n';
const SHEET = 'asanakit: 4\nkind: sheet\nid: monday\nname: Monday\n';

const problemsOf = (text: string, parse: (text: string, name: string) => unknown = parseDocument): readonly string[] => {
  try {
    parse(text, 'a file');
  } catch (error) {
    if (error instanceof FormatError && error.file === 'a file') return error.problems.map(({ message }) => message);
    throw error;
  }
  return [];
};

describe('parseDocument', () => {
  it('reads every kind of document and says which one it is', () => {
    expect([POSE, SHEET].map((text) => parseDocument(text, 'a file').kind)).toEqual(['pose', 'sheet']);
    expect(parseDocument(POSE, 'a file')).toEqual(parsePose(POSE));
    expect(parseDocument(SHEET, 'a file')).toEqual(parseSheet(SHEET));
  });

  it('reads JSON, too', () => {
    expect(parseDocument(JSON.stringify(parsePose(POSE)), 'a file')).toEqual(parsePose(POSE));
  });

  it('lists everything that is wrong for the kind the document has', () => {
    expect(problemsOf(`${SHEET}drishti: x\nprint: { columns: 9 }\n`).map((problem) => problem.split(':')[0])).toEqual(['drishti (line 5)', 'print.columns (line 6)']);
  });
});

describe('the format version', () => {
  const OTHER = 'asanakit (line 1): this file is format 3, this asanakit reads format 4';

  it.each([
    ['a document that is right otherwise', 'asanakit: 3\nid: tree\nname: Tree\n'],
    ['one with every other mistake', 'asanakit: 3\nkind: poem\nid: 7\nid: 8\nconact: [&a .nan, *a]\n<<: {}\n'],
    ['text that breaks off', 'asanakit: 3\nid: [\nname: Tree\n'],
    ['the first of several documents', `asanakit: 3\n---\n${POSE}`],
    ['JSON', '{"id":"tree","asanakit":3}'],
  ])('is the only problem of %s', (_what, text) => {
    for (const parse of [parseDocument, parsePose, parseSheet]) expect(problemsOf(text, parse)).toEqual([OTHER]);
  });

  it.each([
    ['asanakit: 3', '3'], ['asanakit: 5', '5'], ['asanakit: 4.5', '4.5'], ['asanakit: "4"', '"4"'], ['asanakit: [4]', '[4]'], ['asanakit: .nan', 'NaN'],
  ])('must be the number 4: %s', (line, found) => {
    expect(problemsOf(`${line}\nid: tree\n`)).toEqual([`asanakit (line 1): this file is format ${found}, this asanakit reads format 4`]);
  });

  it.each(['id: tree\n', 'asanakit:\nid: tree\n'])('must be there: %j', (text) => {
    expect(problemsOf(text)).toEqual(['asanakit (line 1): this file does not say which format it is; this asanakit reads format 4']);
  });

  it.each([
    ['in quotes', 'asanakit: "3"\nkind: pose\nfigure: [\n', '"3"'], ['in single quotes', "asanakit: '3'\nid: [\n", '"3"'], ['a word', 'asanakit: three\nid: [\n', '"three"'],
    ['in JSON', '{"asanakit": "3", "id": ', '"3"'], ['in JSON that ends after it', '{"asanakit": "3"', '"3"'], ['with an anchor', 'asanakit: &a "3"\nid: *a\n', '"3"'],
  ])('is found %s, also when the text breaks off or breaks a rule further down', (_what, text, found) => {
    expect(problemsOf(text)).toEqual([`asanakit (line 1): this file is format ${found}, this asanakit reads format 4`]);
  });

  it.each([
    ['a quote that is open', 'asanakit: "4\nkind: pose\n', 'the quote that opens here is never closed'], ['an open quote at the end', 'asanakit: "4', 'the quote that opens here is never closed'],
    ['an open quote in one line', '{ asanakit: "4, kind: pose }', 'the quote that opens here is never closed'],
    ['a next line that is indented', 'asanakit: 4\n  kind: pose\nid: [\n', ''], ['a next line without a colon', 'asanakit: 4\n  kind\nid: [\n', ''],
    ['a comma that is missing', '{ asanakit: 4 kind: pose }', ''],
  ])('is not made of what the mistake adds to it: %s', (_what, text, words) => {
    const problems = problemsOf(text);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(words);
    expect(problems[0]).not.toContain('format');
  });

  it('is in the address of the published schema', () => {
    expect(jsonSchema('pose')['$id']).toMatch(/pose-v4\.json$/);
  });
});

describe('the kind', () => {
  const KINDS = 'pose, sheet, collection, backup';

  it.each([
    ['', `kind (line 1): this is missing; it must be one of these words: ${KINDS}`],
    ['kind: poem\n', `kind (line 2): there is no "poem" here; allowed: ${KINDS}`],
    ['kind: poses\n', `kind (line 2): there is no "poses" here; did you mean "pose"? Allowed: ${KINDS}`],
    ['kind: [pose]\n', `kind (line 2): this must be one of these words: ${KINDS}, not a list`],
    ['kind: toString\n', `kind (line 2): there is no "toString" here; allowed: ${KINDS}`],
  ])('must be one this asanakit reads: %j', (line, problem) => {
    const text = `asanakit: 4\n${line}id: tree\ncolour: red\n`;
    for (const parse of [parseDocument, parsePose]) expect(problemsOf(text, parse)).toEqual([problem]);
  });

  it('can be only one of those that a caller wants', () => {
    const wanted = (text: string, name: string): unknown => parseDocument(text, name, ['pose', 'sheet']);
    expect(problemsOf(SHEET, wanted)).toEqual([]);
    expect(problemsOf('asanakit: 4\nkind: collection\n', wanted)).toEqual(['kind (line 2): this is a collection, and a pose or a sheet is needed here']);
  });

  it('must be the one that is asked for, and nothing else is said about the wrong document', () => {
    expect(problemsOf(`${SHEET}print: { columns: 9 }\n`, parsePose)).toEqual(['kind (line 2): this is a sheet, and a pose is needed here']);
    expect(problemsOf(POSE, parseAuthoredSheet)).toEqual(['kind (line 2): this is a pose, and a sheet is needed here']);
  });
});

describe('a pose inside a sheet', () => {
  const sheetWith = (pose: string): string => `${SHEET}poses:\n  - { ${pose} }\n`;

  it('may leave out version and kind, and is a whole pose when it is taken out', () => {
    const [pose] = parseSheet(sheetWith('id: tree, name: Tree')).poses;
    expect(pose).toEqual(parsePose(POSE));
    expect(serializePose(pose as PoseSpec)).toBe(POSE);
  });

  it('is written without them, whether it was given with or without', () => {
    const [short, long] = ['id: tree, name: Tree', 'asanakit: 4, kind: pose, id: tree, name: Tree'].map((pose) => sheetWith(pose));
    expect(parseAuthoredSheet(long ?? '')).toEqual(parseAuthoredSheet(short ?? ''));
    expect(serializeSheet(parseSheet(long ?? ''))).toBe(`${SHEET}poses:\n  - id: tree\n    name: Tree\n`);
  });

  it('must not claim to be something else', () => {
    expect(problemsOf(sheetWith('asanakit: 3, id: tree, name: Tree')))
      .toEqual(['poses.0.asanakit (line 6): this pose is format 3, this asanakit reads format 4']);
    expect(problemsOf(sheetWith('kind: sheet, id: tree, name: Tree'))).toEqual(['poses.0.kind (line 6): this must be "pose", not "sheet"']);
  });

  it('is the only one that may: a pose on its own is written with both', () => {
    expect(serializePose(parseAuthoredPose(POSE))).toBe(POSE);
  });
});
