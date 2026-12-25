import { describe, expect, test } from 'vitest';
import {
  completePose, FormatError, mirrorPose, parseAuthoredPose, parsePose, propSchema, serializePose, type PoseSpecInput, type Problem,
} from './index.js';

/** What a teacher adds to a pose, every field once, in the one form asanakit writes. */
const TAUGHT = `asanakit: 3
kind: pose
id: bridge
name: Bridge
counterposes: [ knees-to-chest, corpse ]
cautions:
  - Keep the head still
modifications:
  - text: Rest the pelvis on a block
    prop: block
  - text: Lift only half way
references:
  - book: A Book of Poses
    page: 12
    plate: 3
  - book: Another Book
review:
  status: reviewed
  date: 2026-12-24
  reference: A Book of Poses, plate 3
source: My own notes
updated: 2026-12-25
by: A teacher
`;

const HEAD = 'asanakit: 3\nkind: pose\nid: bridge\nname: Bridge\n';

const problemsOf = (body: string): readonly Problem[] => {
  try {
    parsePose(HEAD + body, 'bridge.pose.yaml');
  } catch (error) {
    if (error instanceof FormatError) return error.problems;
    throw error;
  }
  return [];
};

const messagesOf = (body: string): string[] => problemsOf(body).map(({ message }) => message);

describe('what a teacher adds to a pose', () => {
  test('is read as it is written', () => {
    expect(parsePose(TAUGHT)).toMatchObject({
      counterposes: ['knees-to-chest', 'corpse'],
      cautions: ['Keep the head still'],
      modifications: [{ text: 'Rest the pelvis on a block', prop: 'block' }, { text: 'Lift only half way' }],
      references: [{ book: 'A Book of Poses', page: 12, plate: 3 }, { book: 'Another Book' }],
      review: { status: 'reviewed', date: '2026-12-24', reference: 'A Book of Poses, plate 3' },
      updated: '2026-12-25',
      by: 'A teacher',
    });
  });

  test('may be left out: the lists are empty then, and the rest is not there', () => {
    const pose = parsePose(HEAD);
    expect(pose).toMatchObject({ counterposes: [], cautions: [], modifications: [], references: [] });
    expect([pose.review, pose.updated, pose.by]).toEqual([undefined, undefined, undefined]);
    expect(serializePose(pose)).toBe(HEAD);
  });

  test('is written back as the same text, also from a pose with its keys in another order', () => {
    expect(serializePose(parsePose(TAUGHT))).toBe(TAUGHT);
    expect(serializePose(parseAuthoredPose(TAUGHT))).toBe(TAUGHT);
    const turned = Object.fromEntries(Object.entries(parseAuthoredPose(TAUGHT)).reverse()) as PoseSpecInput;
    expect(serializePose(turned)).toBe(TAUGHT);
    expect(completePose(turned)).toEqual(parsePose(TAUGHT));
  });

  test('has no side, so mirroring leaves all of it alone', () => {
    const words = `${HEAD}modifications: [{ text: Bend the left knee, prop: strap }]\nupdated: 2026-12-25\n`;
    expect(mirrorPose(parsePose(TAUGHT))).toEqual(parsePose(TAUGHT));
    expect(mirrorPose(parsePose(words))).toEqual(parsePose(words));
  });

  test.each(propSchema.options.map((option) => option.shape.type.value))('a modification can need a %s', (prop) => {
    expect(problemsOf(`modifications: [{ text: T, prop: ${prop} }]\n`)).toEqual([]);
  });
});

/** Each wrong value, and all that is said about it. */
const WRONG: readonly (readonly [what: string, body: string, messages: readonly string[]])[] = [
  ['counterposes that are no ids', 'counterposes:\n  - corpse\n  - Corpse Pose\n', [
    'counterposes.1 (line 7): "Corpse Pose" is no id; use small letters, digits and single hyphens between them, such as "corpse-pose"',
  ]],
  ['one caution without its list', 'cautions: Slowly\n', ['cautions (line 5): this must be a list, not the text "Slowly". Write [Slowly]']],
  ['modifications', 'modifications:\n  - prop: blok\n  - { text: "" }\n  - Bend the knees\n', [
    'modifications.0.text (line 6): this is missing; it must be text that is not empty',
    'modifications.0.prop (line 6): there is no "blok" here; did you mean "block"? Allowed: ground, mat, block, strap, wall, bolster, chair, blanket',
    'modifications.1.text (line 7): this text is empty; write at least one letter',
    'modifications.2 (line 8): this must be a map with keys from text, prop, not the text "Bend the knees"',
  ]],
  ['references', 'references:\n  - { page: 12 }\n  - { book: B, page: 0, plate: 1.5 }\n  - { book: B, pages: 12 }\n', [
    'references.0.book (line 6): this is missing; it must be text that is not empty',
    'references.1.page (line 7): this must be a whole number of 1 or more, not 0',
    'references.1.plate (line 7): this must be a whole number of 1 or more, not 1.5',
    'references.2.pages (line 8): the format has no such key; did you mean "page"? Allowed: book, page, plate',
  ]],
  ['a status that is not on the list', 'review:\n  status: checked\n', ['review.status (line 6): there is no "checked" here; allowed: draft, reviewed']],
  ['a review without a status', 'review: { date: 2026-12-25 }\n', ['review.status (line 5): this is missing; it must be one of these words: draft, reviewed']],
  ['reviewed, but not when and against what', 'review:\n  status: reviewed\n', [
    'review.date (line 5): this is missing; it must be a date such as 2026-12-25',
    'review.reference (line 5): this is missing; it must be text',
  ]],
  ['an author that is no text', 'by: 7\n', ['by (line 5): this must be text, not 7. Put it in quotes: "7"']],
];

describe('is refused with its place when it is wrong', () => {
  test.each(WRONG)('%s', (_what, body, messages) => expect(messagesOf(body)).toEqual(messages));

  test('a draft needs neither a date nor a reference', () => expect(problemsOf('review: { status: draft }\n')).toEqual([]));
});

describe('a date', () => {
  test.each(['2026-12-25', '"2026-12-25"', '2028-02-29'])('%s is a string', (date) => {
    expect(parsePose(`${HEAD}updated: ${date}\n`).updated).toBe(date.replaceAll('"', ''));
  });

  test.each(['25.12.2026', '2026-12', '2026-1-5', '2026-02-30', '2027-02-29', '2026-12-25T10:00:00Z', 'yesterday'])('%s is none', (date) => {
    const line = `is no date; write year, month and day of a day that exists, such as 2026-12-25`;
    expect(messagesOf(`updated: ${date}\n`)).toEqual([`updated (line 5): "${date}" ${line}`]);
    expect(messagesOf(`review: { status: draft, date: ${date} }\n`)).toEqual([`review.date (line 5): "${date}" ${line}`]);
    expect(problemsOf(`updated: ${date}\n`)).toMatchObject([{ code: 'not-a-date', received: date, path: ['updated'] }]);
  });

  test('a year alone is a number and no date', () => {
    expect(messagesOf('updated: 2026\n')).toEqual(['updated (line 5): this must be a date such as 2026-12-25, not 2026']);
  });
});
