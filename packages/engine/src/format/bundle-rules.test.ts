import { describe, expect, it } from 'vitest';
import {
  contentHash, isDocumentFile, isDocumentText, readBundle, serializeDocument, writeBundle, type AnyDocumentInput, type BackupSpecInput, type CollectionSpecInput, type ContentHash,
  type PoseSpecInput, type SheetSpecInput,
} from './index.js';

const NOBODY_HAS: ContentHash = `sha256:${'0'.repeat(64)}`;

const pose = (id: string): PoseSpecInput => ({ asanakit: 3, kind: 'pose', id, name: `Name of ${id}` });
const backup = (items: BackupSpecInput['items']): BackupSpecInput => ({ asanakit: 3, kind: 'backup', date: '2026-12-25', items });
const collection = (items: CollectionSpecInput['items']): CollectionSpecInput => ({ asanakit: 3, kind: 'collection', id: 'training', name: 'Training', items });

const TREE = pose('tree');
const PALM = pose('palm');
const [TREE_TEXT, PALM_TEXT] = [serializeDocument(TREE), serializeDocument(PALM)];
const TREE_HASH = await contentHash(TREE);

describe('a hash in a list that nobody can compare', () => {
  const loose: SheetSpecInput = {
    asanakit: 3, kind: 'sheet', id: 'week', name: 'Week', sections: [{ name: 'A', steps: [{ pose: 'tree' }] }], poses: [{ id: 'tree' }, { id: 'unused' }],
  };
  const problem = { code: 'pose-not-pinned', document: 2, path: ['poses', 0], pose: 'tree' };

  it.each<readonly [string, AnyDocumentInput]>([
    ['a backup', backup([{ kind: 'sheet', id: 'week', hash: NOBODY_HAS }])], ['a collection', collection([{ kind: 'sheet', id: 'week', hash: NOBODY_HAS }])],
  ])('is told in %s, where the sheet does not say which exact pose it means', async (_what, header) => {
    const { documents, problems } = await readBundle(writeBundle([header, loose]));
    expect(problems).toMatchObject([problem]);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.message).toContain('a sheet must say which exact pose it means; give "tree" its hash');
    expect(documents).toMatchObject([{ id: 'week' }]);
  });
});

it('a variation in a list with a hash has to say which exact base it means', async () => {
  const low: PoseSpecInput = { ...pose('low'), extends: { id: 'tree' } } as PoseSpecInput;
  const { problems } = await readBundle(writeBundle([collection([{ kind: 'pose', id: 'low', hash: NOBODY_HAS }]), low]));
  expect(problems).toMatchObject([{ code: 'base-not-pinned', document: 2, path: ['extends'], base: 'tree' }]);
  const saved = await readBundle(writeBundle([backup([{ kind: 'pose', id: 'low', hash: NOBODY_HAS }]), low]));
  expect(saved.problems).toMatchObject([{ code: 'base-not-in-file', document: 2, base: 'tree' }]);
  expect(saved.problems).toHaveLength(1);
});

describe('a pose that nothing names by its hash', () => {
  const damagedWith = (more: string): string => `${PALM_TEXT.replace('name:', 'nmae:')}${more}\n`;
  const read = (more: string) => readBundle([serializeDocument(collection([])), TREE_TEXT, damagedWith(more)].join('---\n'));

  it.each([
    ['a comment', `# ${TREE_HASH}`], ['a text', `description: made from ${TREE_HASH}`],
    ['its trail', `derivedFrom: [{ id: tree, name: Tree, hash: "${TREE_HASH}" }]`],
  ])('is given out and told, also when %s of a damaged document has the hash', async (_what, more) => {
    const { documents, carried, problems } = await read(more);
    expect(documents).toMatchObject([{ id: 'tree' }]);
    expect(carried.size).toBe(0);
    expect(problems.filter(({ code }) => code === 'document-not-listed')).toMatchObject([{ document: 2, id: 'tree' }]);
  });

  it.each([
    ['base', `extends: { id: tree, hash: "${TREE_HASH}" }`], ['pin', `poses: [{ id: tree, hash: "${TREE_HASH}" }]`],
    ['base inside a sheet', `poses: [{ id: a, name: A, extends: { id: tree, hash: "${TREE_HASH}" } }]`],
    ['base in a text that breaks further down', `extends: { id: tree, hash: "${TREE_HASH}" }\ncues: [`],
  ])('is not one that a damaged document names as its %s', async (_what, more) => {
    const { documents, carried, problems } = await read(more);
    expect(documents).toEqual([]);
    expect([...carried.keys()]).toEqual([TREE_HASH]);
    expect(problems.every(({ document }) => document === 3)).toBe(true);
  });
});

describe('the version of the first document', () => {
  it.each(['"2"', '"3"', 'three', 'true', '[3]'])('refuses the whole file when it is %s', async (version) => {
    const { documents, problems } = await readBundle(`${TREE_TEXT.replace('asanakit: 3', `asanakit: ${version}`)}---\n${PALM_TEXT}`);
    expect(documents).toEqual([]);
    expect(problems).toMatchObject([{ code: 'wrong-version', path: ['asanakit'], line: 1, message: expect.stringContaining('this file is format') as string }]);
    expect(problems).toHaveLength(1);
  });

  it('refuses the whole file also when that document breaks off', async () => {
    const { documents, problems } = await readBundle(`asanakit: "2"\nkind: pose\nfigure: [\n---\n${PALM_TEXT}`);
    expect(documents).toEqual([]);
    expect(problems).toMatchObject([{ code: 'wrong-version', received: '2' }]);
  });

  it('is only damaged when it says no version: the key is not there or has no value', async () => {
    for (const line of ['', 'asanakit:\n', 'asanakit: null\n', 'asanakit: ~\n']) {
      expect((await readBundle(`${TREE_TEXT.replace('asanakit: 3\n', line)}---\n${PALM_TEXT}`)).documents).toMatchObject([{ id: 'palm' }]);
    }
  });

  it('is not the one of a pose inside it', async () => {
    const sheet = '{ asanakit: 3, kind: sheet, id: week, name: Week, poses: [{ asanakit: 2, id: a, name: A }] }\n';
    const { documents, problems } = await readBundle(`${sheet}---\n${PALM_TEXT}`);
    expect(documents).toMatchObject([{ id: 'palm' }]);
    expect(problems).toMatchObject([{ code: 'wrong-version', document: 1, path: ['poses', 0, 'asanakit'] }]);
  });
});

describe('a text is a document', () => {
  const LINK = 'https://example.org/#/i/1.abc';

  it.each([
    ['in lines', TREE_TEXT], ['in braces', `{asanakit: 3, kind: pose, description: "See ${LINK} for more"}`], ['as JSON', JSON.stringify(TREE)],
    ['in another version', 'asanakit: 2\nid: tree\n'], ['that breaks off', `{ asanakit: 3, description: "See ${LINK}`], ['after a line of a message', `Hi Anna\n${TREE_TEXT}source: ${LINK}`],
    ['after a greeting and a comment', `Hi Anna\n# My tree\n${TREE_TEXT}`], ['after a greeting, in braces', 'Hi Anna\n{kind: pose, asanakit: 3}'],
    ['in braces, and not first', '{ kind: pose,\n  id: tree, asanakit: 3 }'],
    ['after another text', `Hello\n---\n${TREE_TEXT}`],
  ])('when it says its version: %s', (_what, text) => expect(isDocumentText(text)).toBe(true));

  it.each([
    ['nothing', ''], ['a sentence', 'See you on Tuesday'], ['a link', LINK], ['a message around a link', `Our practice in asanakit:\n${LINK} See you!`],
    ['a map of something else', 'name: Tree\n'], ['a list', '[asanakit]'], ['a word before a link', `asanakit Studio: ${LINK}`],
  ])('and not when it is %s', (_what, text) => expect(isDocumentText(text)).toBe(false));
});

describe('a file is made of documents', () => {
  it.each([
    ['in lines', TREE_TEXT, true], ['as JSON on many lines', JSON.stringify(TREE, null, 2), true], ['in another version', 'asanakit: 2\nid: tree\n', true],
    ['with several of them', `kind: pose\n---\n${TREE_TEXT}`, true],
    ['but not when a program only names asanakit', '{\n  "name": "studio",\n  "bin": {\n    "asanakit": "bin.js"\n  }\n}\n', false],
    ['but not when it is empty', '', false],
  ])('%s', (_what, text, expected) => expect(isDocumentFile(text)).toBe(expected));
});

describe('the line "..."', () => {
  it('ends no document of a file with several: it is told, and nothing is lost', async () => {
    const { documents, problems } = await readBundle(`${TREE_TEXT}...\n---\n${PALM_TEXT}... # the end\n`);
    expect(documents).toMatchObject([{ id: 'tree' }, { id: 'palm' }]);
    expect(problems).toMatchObject([{ code: 'end-mark', document: 1, line: 5, column: 1 }, { code: 'end-mark', document: 2, line: 11, column: 1 }]);
  });

  it('may end a document that is alone, as in any YAML', async () => {
    expect((await readBundle(`${TREE_TEXT}...\n`)).problems).toEqual([]);
  });
});
