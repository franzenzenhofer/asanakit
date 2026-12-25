import {
  completePose, completeSheet, FormatError, parseAnyPose, parseAuthoredPose, parseDocument, parsePose, parseSheet, placesIn, samePose, serializePose,
  serializeSheet, type Path, type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';
import * as fc from 'fast-check';
import { expect } from 'vitest';
import { poses, sheets, unroundedPoses, variations } from './documents.js';
import { law } from './law.js';
import { texts } from './values.js';

law('a pose is the same after writing and reading, and so is its text', poses, (pose) => {
  const text = serializePose(pose);
  const read = parsePose(text);
  expect(read).toEqual(completePose(pose));
  expect(serializePose(read)).toBe(text);
});

/** One breath is what a step without a count means. Writing leaves it out and reading does not fill it in: section 12 of the spec. */
const withoutOneBreath = (sheet: SheetSpec): SheetSpec => ({
  ...sheet,
  sections: sheet.sections.map((section) => ({
    ...section, steps: section.steps.map(({ count, ...step }) => (count === undefined || count === 1 ? step : { ...step, count })),
  })),
});

law('a sheet is the same after writing and reading, and so is its text', sheets, (sheet) => {
  const text = serializeSheet(sheet);
  const read = parseSheet(text);
  expect(read).toEqual(withoutOneBreath(completeSheet(sheet)));
  expect(serializeSheet(read)).toBe(text);
});

law('a variation says the same after writing and reading', variations, (variation) => {
  const text = serializePose(variation);
  expect(serializePose(parseAnyPose(text))).toBe(text);
});

law('a pose with more digits than a file keeps can be read again and has the same content', unroundedPoses, (pose) => {
  const read = parsePose(serializePose(completePose(pose)));
  expect(samePose(read, pose)).toBe(true);
});

const pathsIn = (value: unknown): Path[] => {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => {
    const step = Array.isArray(value) ? Number(key) : key;
    return [[step], ...pathsIn(item).map((path) => [step, ...path])];
  });
};

law('the place of a key is where the key stands in the text', fc.tuple(poses, fc.nat()), ([pose, pick]) => {
  const text = serializePose(pose);
  const paths = pathsIn(parseAuthoredPose(text)).filter((path) => typeof path.at(-1) === 'string');
  const path = paths[pick % paths.length] as Path;
  const { line = 0, column = 0 } = placesIn(text)(path);
  const found = text.split('\n')[line - 1]?.slice(column - 1) ?? '';
  const key = String(path.at(-1));
  expect([key, JSON.stringify(key)].some((written) => found.startsWith(written)), `${path.join('.')} at ${found}`).toBe(true);
});

const damages = fc.record({ pose: poses, at: fc.nat(), length: fc.nat({ max: 20 }), put: texts });

law('a damaged text is read, or refused in our own words', damages, ({ pose, at, length, put }) => {
  const text = serializePose(pose);
  const from = at % text.length;
  try {
    parseDocument(text.slice(0, from) + put + text.slice(from + length), 'a file');
  } catch (error) {
    if (!(error instanceof FormatError)) throw error;
    expect(error.problems.length).toBeGreaterThan(0);
  }
});
