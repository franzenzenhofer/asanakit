import { describe, expect, it } from 'vitest';
import { BONE_IDS } from '../core/types.js';
import { FormatError, parseDocument, type Problem, type ProblemCode } from './index.js';

type Fields = Record<string, unknown>;

const TRAIL = [{ id: 'o', name: 'O', hash: `sha256:${'0'.repeat(64)}`, by: 'B' }];

/** Every sort of place the three kinds of documents have: each map of the format once, with all of its fields. */
const STEPS = [{ name: 'A', steps: [{ pose: 'p', label: 'L', breath: 'hold', count: 5, side: 'both', note: 'N' }], derivedFrom: TRAIL }];
const LABEL = { label: 'L', color: 'red' };
const FIGURE = {
  grounded: true, root: { position: [0, 1, 0], yaw: 1, pitch: 1, roll: 1, scale: 1 },
  joints: {
    spine: 10, shinL: { flex: 10, abduct: 1, twist: 1 }, shinR: { extend: 1, adduct: 1, externalRotation: 1 },
    thighL: { internalRotation: 1 },
  },
  aim: { head: { azimuth: 90, elevation: 10, twist: 1 } },
};
const HEAD = { sanskrit: 'S', translation: 'T', aliases: ['A'], family: 'f', difficulty: 1, description: 'D', tags: ['t'], breath: 'hold', drishti: 'nasagra', shows: 'left' };
const START = { asanakit: 3, kind: 'pose', id: 'p', name: 'P' };
const PROPS = {
  props: [
    { type: 'ground', y: 0, width: 2 }, { type: 'mat', at: [0, 0], y: 0, width: 1, length: 1, thickness: 1, yaw: 90 },
    { type: 'block', at: 'toeL', rotation: 1, width: 1, height: 1 }, { type: 'strap', from: 'toeL', to: 'handTipL', sag: 1 },
    { type: 'wall', x: 1, facing: 'left' }, { type: 'bolster', at: [0, 0], y: 0, length: 1, diameter: 1, yaw: 90 },
    { type: 'chair', at: [0, 0], y: 0, width: 1, depth: 1, seatHeight: 1, backHeight: 1, yaw: 90 },
    { type: 'blanket', at: [0, 0], y: 0, width: 1, length: 1, thickness: 1, yaw: 90 },
  ],
};
const ANNOTATIONS = {
  annotations: [
    { type: 'angle', at: 'kneeL', from: 'hipJointL', to: 'ankleL', radius: 1, ...LABEL },
    { type: 'line', from: 'toeL', to: 'headTop', dashed: true, extend: 1, ...LABEL },
    { type: 'plumb', at: 'headTop', dashed: true, ...LABEL }, { type: 'arrow', from: 'chest', to: 'headTop', curve: 1, ...LABEL },
    { type: 'label', at: 'waist', text: 'Waist', offset: [0, 0], ...LABEL }, { type: 'point', at: 'chest', ...LABEL },
  ],
};
const REST = {
  ...HEAD, cues: ['c'], contact: ['toeL'], muscles: { engaged: ['quadriceps'], stretched: ['hamstrings'] }, camera: { azimuth: 30, elevation: 1, roll: 1 },
  source: 'S',
};
const TAUGHT = {
  counterposes: ['q'], cautions: ['c'], modifications: [{ text: 'T', prop: 'block' }], references: [{ book: 'B', page: 1, plate: 1 }],
  review: { status: 'reviewed', date: '2026-12-25', reference: 'R' }, derivedFrom: TRAIL, updated: '2026-12-25', by: 'B',
};
const EXPECT = {
  expect: [
    { touch: ['toeL', 'toeR'], within: 1 }, { apart: ['toeL', 'toeR'], atLeast: 1 }, { onFloor: 'toeL' }, { offFloor: 'kneeL' },
    { level: ['toeL', 'toeR'] }, { stacked: ['kneeL', 'toeL'] }, { straight: 'kneeL', within: 5 }, { bent: 'kneeR', atLeast: 90 },
    { twist: 30 }, { faces: 'up' },
  ],
};
const POSE = { ...START, ...REST, ...TAUGHT, ...EXPECT, figure: FIGURE, ...PROPS, ...ANNOTATIONS };
const BASE = { extends: { id: 'q', hash: `sha256:${'0'.repeat(64)}` } };
const VARIATION = { ...POSE, ...BASE };
const SEQUENCE = { asanakit: 3, kind: 'sequence', id: 's', name: 'S', tradition: 'T', description: 'D', sections: STEPS };
const SHEET = {
  asanakit: 3, kind: 'sheet', id: 's', name: 'S', description: 'D', paper: 'a4', orientation: 'portrait', columns: 4, style: 'stick',
  show: { sanskrit: true, breath: true, numbers: true, cues: true }, header: 'H', footer: 'F', startSide: 'left', sections: STEPS,
  poses: [{ id: 'q', name: 'Q', camera: 'side' }], derivedFrom: TRAIL,
};

/** One of each thing that can stand in the wrong place. `undefined` takes the entry away. */
const WRONG: readonly unknown[] = [
  undefined, null, true, 0.5, -1e300, 1e300, '', 'zzzzz', 'Not An Id!', [], [1], ['a', 'b', 'c', 'd'], {}, { typo: 1 }, { type: 'typo' },
];

/** The document once for every place in it and everything that can stand there instead. */
const brokenAt = (value: unknown, wrong: unknown): unknown[] => {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => {
    const put = (other: unknown): unknown => (Array.isArray(value) ? value.with(Number(key), other) : { ...value, [key]: other });
    return [put(wrong), ...brokenAt(item, wrong).map(put)];
  });
};

const problemsOf = (document: unknown): readonly Problem[] => {
  try {
    parseDocument(JSON.stringify(document, null, 1), 'a file');
  } catch (error) {
    if (error instanceof FormatError) return error.problems;
    throw error;
  }
  return [];
};

/** What the schema library would say, and what JavaScript prints when a value has no words. */
const FOREIGN_WORDS = /invalid|expected|too (small|big)|unrecognized|received|undefined|\[object|NaN|union|discriminator/i;

const isSaidWell = ({ message, line, column }: Problem): boolean =>
  !FOREIGN_WORDS.test(message) && !message.includes('\n') && line !== undefined && column !== undefined;

const DOCUMENTS: readonly (readonly [string, Fields])[] = [
  // A pose in parts: every broken field is a text to read, and short texts keep this test fast on a slow machine.
  ['pose', { ...START, ...REST }], ['pose with a figure', { ...START, figure: FIGURE }], ['pose with props', { ...START, ...PROPS }],
  ['pose with claims', { ...START, ...EXPECT }], ['pose with words of a teacher', { ...START, ...TAUGHT }],
  ['pose with annotations', { ...START, ...ANNOTATIONS }],
  ['variation', { ...START, ...BASE, ...REST }], ['variation with a figure', { ...START, ...BASE, figure: FIGURE }],
  ['sequence', SEQUENCE], ['sheet', SHEET],
];

/** Every code that can come out of a schema. The other codes belong to the text, the kind of file and the library. */
const FROM_SCHEMAS: readonly ProblemCode[] = [
  'axis-twice', 'azimuth-at-pole', 'base-needed', 'joint-and-aim', 'landmark-twice', 'limit-of-another', 'missing', 'no-text', 'not-a-date', 'not-a-hash', 'not-an-id', 'not-one-relation', 'not-whole', 'out-of-range',
  'twist-of-zero', 'unknown-key', 'unknown-word', 'wrong-length', 'wrong-type', 'wrong-version',
];

describe.each(DOCUMENTS)('a %s', (_kind, document) => {
  it('is right before anything is broken', () => expect(problemsOf(document)).toEqual([]));

  it.each(WRONG.map((wrong) => [wrong]))('with %j in every place gets problems in our own words', (wrong) => {
    const problems = brokenAt(document, wrong).flatMap(problemsOf);
    expect(problems.filter((problem) => !isSaidWell(problem)).map(({ message }) => message)).toEqual([]);
    // Nothing that may be left out is a problem when it is missing, so only this one can be quiet in part.
    expect(problems.length).toBeGreaterThan(0);
  });
});

it('all codes of the schemas were among them', () => {
  const small = { ...START, difficulty: 1, updated: '2026-12-25', breath: 'hold', figure: { root: { position: [0, 1, 0] }, aim: FIGURE.aim } };
  const problems = WRONG.flatMap((wrong) => brokenAt(small, wrong).flatMap(problemsOf));
  const inline = problemsOf({ ...SHEET, poses: [{ asanakit: 2, id: 'q', name: 'Q', ...BASE }] });
  const noHash = problemsOf({ ...START, extends: { id: 'q', hash: 'zzzzz' } });
  const twoThings = problemsOf({ ...POSE, figure: { joints: { neck: { flex: 1, extend: 1 } } } });
  const twice = problemsOf({ ...POSE, figure: { joints: { neck: 1 }, aim: { neck: {} } } });
  const claims = problemsOf({ ...POSE, expect: [{}, { twist: 0 }, { twist: 30, within: 5 }, { level: ['toeL', 'toeL'] }] });
  const found = new Set([...problems, ...inline, ...noHash, ...twoThings, ...twice, ...claims].map(({ code }) => code));
  expect([...found].filter((code) => code !== 'wrong-kind').sort()).toEqual([...FROM_SCHEMAS].sort());
});

const keysIn = (value: unknown): string[] => {
  if (typeof value !== 'object' || value === null) return [];
  const inner = Object.values(value).flatMap(keysIn);
  return Array.isArray(value) ? inner : [...Object.keys(value), ...inner];
};

it.each([['pose', POSE], ['variation', VARIATION], ['sequence', SEQUENCE], ['sheet', { ...SHEET, poses: [POSE] }]])('the %s of this test has every field of the format, also a new one', (_kind, document) => {
  const wrong = [{ ...document, typo: 1 }, ...brokenAt(document, { typo: 1 }), ...brokenAt(document, { type: 'typo' })];
  const fields = wrong.flatMap(problemsOf).flatMap((problem) => (problem.code === 'unknown-key' ? problem.allowed.words : []));
  const bones: readonly string[] = BONE_IDS;
  const present = new Set([...keysIn(document), ...bones]);
  expect(fields.length).toBeGreaterThan(5);
  expect([...new Set(fields)].filter((field) => !present.has(field))).toEqual([]);
});
