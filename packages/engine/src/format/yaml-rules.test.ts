import { describe, expect, it } from 'vitest';
import { FormatError, parseDocument, parsePose, serializePose } from './index.js';

const POSE = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n';

const problemsOf = (text: string): readonly string[] => {
  try {
    parseDocument(text, 'a file');
  } catch (error) {
    if (error instanceof FormatError) return error.problems;
    throw error;
  }
  return [];
};

const ANCHOR = 'anchors (&name) are not allowed';
const ALIAS = 'aliases (*name) are not allowed; write the value itself';
const TAG = 'tags (!name) are not allowed';
const MERGE = 'merge keys (<<) are not allowed; write the entries themselves';
const FINITE = 'every number must be finite';
const TWICE = 'this key is given twice';

describe('YAML that a document must not use', () => {
  it.each([
    ['an anchor', 'cues: &all [Breathe]', [`cues: ${ANCHOR}`]],
    ['an anchor on a key', '&k cues: [Breathe]', [`cues: ${ANCHOR}`]],
    ['an alias', 'cues: [&a Breathe, *a]', [`cues.0: ${ANCHOR}`, `cues.1: ${ALIAS}`]],
    ['an alias of nothing', 'cues: [*a]', [`cues.0: ${ALIAS}`]],
    ['an alias as a key', '*a : 1', [`(root): ${ALIAS}`]],
    ['a tag that changes the type', 'english: !!str 7', [`english: ${TAG}`]],
    ['a tag that changes nothing', 'cues: !!seq [Breathe]', [`cues: ${TAG}`]],
    ['a tag nobody knows', 'figure: !figure {}', [`figure: ${TAG}`]],
    ['a tag on a key', '!!str cues: []', [`cues: ${TAG}`]],
    ['a merge key', 'figure: { <<: { mirror: true } }', [`figure.<<: ${MERGE}`]],
    ['a merge key where any key may stand', 'x-a: [{ <<: { b: 1 } }]', [`x-a.0.<<: ${MERGE}`]],
    ['a key twice', 'breath: hold\nfigure: { joints: { shinL: 1, shinL: 2 } }\nbreath: free', [`figure.joints.shinL: ${TWICE}`, `breath: ${TWICE}`]],
    ['a key twice that is one as text only', 'x-a: { 1: a, "1": b }', [`x-a.1: ${TWICE}`]],
    ['a key that is a list', 'x-a: { ? [1, 2] : b }', ['x-a: a key must be a word, not a list or a map']],
    ['a key named __proto__', 'figure: { __proto__: { mirror: true } }', ['figure.__proto__: this key is not allowed']],
    ['a key named __proto__ where any key may stand', 'x-a: { "__proto__": 1 }', ['x-a.__proto__: this key is not allowed']],
    ['infinity', 'figure: { root: { yaw: .inf } }', [`figure.root.yaw: ${FINITE}`]],
    ['a number that is none', 'x-a: [.nan]', [`x-a.0: ${FINITE}`]],
    ['a number too large to hold', 'difficulty: 1e999', [`difficulty: ${FINITE}`]],
  ])('%s', (_what, line, problems) => {
    expect(problemsOf(`${POSE}${line}\n`)).toEqual(problems);
  });

  it('an older YAML, in which other words are true and false', () => {
    expect(problemsOf(`%YAML 1.1\n---\n${POSE}`)).toEqual(['(root): the file says it is YAML 1.1; a document is YAML 1.2']);
    expect(problemsOf(`%YAML 1.2\n---\n${POSE}`)).toEqual([]);
  });

  it('several documents in one text', () => {
    for (const more of [POSE, '']) {
      expect(problemsOf(`${POSE}---\n${more}`)).toEqual(['(root): there are several documents in this text, and only one can be read']);
    }
    expect(problemsOf(`---\n${POSE}...\n`)).toEqual([]);
  });

  it.each(['', ' \n', '# only a comment\n', '---\n', 'null'])('a text without a document: %j', (text) => {
    expect(problemsOf(text)).toEqual(['(root): the text is empty']);
  });

  it.each(['tree', '[1, 2]', '3'])('a text that is no map: %s', (text) => {
    expect(problemsOf(text)).toEqual(['(root): a document is a map of keys and values, and this is none']);
  });

  it('text that is no YAML is told where it breaks, once', () => {
    const problems = problemsOf('asanakit: 3\n  kind: pose\nid: tree\n');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('line 1');
    expect(problemsOf(`${POSE}x-a: ${'['.repeat(100_000)}`)).toHaveLength(1);
  });
});

it('words that only look like these are kept', () => {
  const text = `${POSE}x-a: { "<<": "*a", b: "&c", c: "!d", d: ".inf", constructor: 1 }\n`;
  const pose = parsePose(text);
  expect(pose).toHaveProperty('x-a', { '<<': '*a', b: '&c', c: '!d', d: '.inf', constructor: 1 });
  expect(parsePose(serializePose(pose))).toEqual(pose);
});
