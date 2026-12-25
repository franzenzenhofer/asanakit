import { expect, it } from 'vitest';
import { FormatError, parseDocument } from './index.js';

const HEAD = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n';

const problemsOf = (text: string): readonly string[] => {
  try {
    parseDocument(text, 'a file');
  } catch (error) {
    if (error instanceof FormatError) return error.problems.map(({ message }) => message);
    throw error;
  }
  return [];
};

/** The mistakes people make in YAML. Each one is a line with its place and what to do, not a picture of the file. */
it.each([
  ['a tab', 'figure:\n\tgrounded: true', 'line 6, column 1: a tab cannot indent'],
  ['a key that is indented too little', 'figure:\n    grounded: true\n  joints: {}', 'line 7, column 1: the indentation breaks here'],
  ['a line that is indented too far', 'breath: hold\n  difficulty: 1', 'line 5, column 9: a key cannot start inside a value'],
  ['no space after the colon', 'breath:hold\ndifficulty: 1', 'line 5, column 1: a key and its value need a colon and a space'],
  ['an open bracket', 'contact: [toeL, toeR\nbreath: hold', 'line 6, column 1: the indentation breaks here, or a [ or { before this place is not closed'],
  ['a bracket that a comment hides', 'annotations: [{ color: #f00 }]\nbreath: hold', 'line 6, column 1: the indentation breaks here, or a [ or { before this place is not closed'],
  ['a bracket too many', 'figure: { grounded: true } }', 'line 5, column 28: this does not belong'],
  ['a quote that is never closed', 'description: "Stand\nbreath: hold\ndifficulty: 1', 'line 5, column 14: the quote that opens here is never closed'],
  ['an apostrophe in single quotes', "description: 'don't fall'", 'line 5, column 19: this does not belong'],
  ['no comma', 'figure: { grounded: true joints: {} }', 'line 5, column 21: a comma is missing'],
  ['a text that starts with a sign of YAML', 'description: @home', 'line 5, column 14: a text cannot start with this character'],
  ['a backslash', 'description: "a\\qb"', 'line 5, column 16: a backslash in double quotes'],
  ['a mark given twice', 'description: &a &b text', 'line 5, column 17: this is no YAML'],
])('%s', (_what, lines, start) => {
  const [problem, ...others] = problemsOf(`${HEAD}${lines}\n`);
  expect(problem?.slice(0, start.length)).toBe(start);
  expect(problem).not.toContain('\n');
  expect(others).toEqual([]);
});

it('a key and value without a space inside { } is told about the space', () => {
  expect(problemsOf(`${HEAD}figure: { root: { yaw:90 } }\n`)).toEqual([
    'figure.root.yaw:90 (line 5): the format has no such key; a colon needs a space after it; allowed: position, yaw, pitch, roll, scale',
  ]);
});
