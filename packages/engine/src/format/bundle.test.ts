import { describe, expect, it } from 'vitest';
import {
  applyVariation, contentHash, parsePose, parseSheet, readBundle, serializeDocument, writeBundle,
  type AnyDocumentInput, type BackupSpecInput, type CollectionSpecInput, type ContentHash, type PoseSpecInput, type SheetSpecInput, type VariationSpec,
} from './index.js';

const pose = (id: string, more: Partial<PoseSpecInput> = {}): PoseSpecInput => ({ asanakit: 3, kind: 'pose', id, name: `Name of ${id}`, ...more });
const sheet = (id: string, more: Partial<SheetSpecInput> = {}): SheetSpecInput => ({ asanakit: 3, kind: 'sheet', id, name: `Name of ${id}`, ...more });
const collection = (items: CollectionSpecInput['items']): CollectionSpecInput => ({ asanakit: 3, kind: 'collection', id: 'training', name: 'Training', items });
const backup = (items: BackupSpecInput['items']): BackupSpecInput => ({ asanakit: 3, kind: 'backup', date: '2026-12-25', items });
const variationOf = (id: string, base: string, hash?: ContentHash): VariationSpec =>
  ({ asanakit: 3, kind: 'pose', id, name: `Name of ${id}`, extends: { id: base, ...(hash === undefined ? {} : { hash }) }, breath: 'hold' });

const OLD = pose('tree', { description: 'As it was' });
const NOW = pose('tree', { description: 'As it is' });
const OLD_HASH = await contentHash(OLD);
const NOW_HASH = await contentHash(NOW);
const LOW = variationOf('low-tree', 'tree', OLD_HASH);
const LOW_HASH = await contentHash(applyVariation(OLD, LOW));
const OTHER_HASH: ContentHash = `sha256:${'0'.repeat(64)}`;

const read = async (documents: readonly AnyDocumentInput[]): ReturnType<typeof readBundle> => readBundle(writeBundle(documents));
const messages = async (text: string): Promise<readonly string[]> => (await readBundle(text)).problems.map(({ message }) => message);
const ids = ({ documents }: Awaited<ReturnType<typeof readBundle>>): readonly string[] => documents.map(({ id }) => id);

const POSE = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n';
const PALM = 'asanakit: 3\nkind: pose\nid: palm\nname: Palm\n';

describe('a file with several documents', () => {
  it('gives every document, and writing them again gives the same bytes', async () => {
    const many = Array.from({ length: 200 }, (_, index) => (index % 4 === 0
      ? sheet(`sheet-${index}`, { sections: [{ name: 'A', steps: [{ pose: 'a', note: 'One\n---\nTwo' }] }], poses: [{ id: 'a', name: 'A' }] })
      : pose(`pose-${index}`, { figure: { joints: { shinL: index } }, cues: ['Breathe', '--- and hold'] })));
    const text = writeBundle(many);
    const { documents, problems } = await readBundle(text);
    expect(problems).toEqual([]);
    expect(documents).toHaveLength(200);
    expect(writeBundle(documents)).toBe(text);
  });

  it('loses only the damaged one, and says which and where', async () => {
    const texts = Array.from({ length: 200 }, (_, index) => serializeDocument(pose(`pose-${index}`)));
    const broken = texts.with(120, texts[120]?.replace('name:', 'nmae:') ?? '');
    const { documents, problems } = await readBundle(broken.join('---\n'));
    expect(documents).toHaveLength(199);
    expect(problems.map(({ code, document, line }) => [code, document, line])).toEqual([['missing', 121, 601], ['unknown-key', 121, 604]]);
    const noText = await readBundle(texts.with(120, 'asanakit: 3\nname: "Tree\n').join('---\n'));
    expect(noText.documents).toHaveLength(199);
    expect(noText.problems.map(({ message }) => message)).toEqual(['document 121, line 602, column 7: the quote that opens here is never closed']);
  });

  it.each([
    ['an open quote', 'description: "Stand', 'line 10, column 14: the quote that opens here is never closed'],
    ['an open bracket', 'contact: [toeL', 'line 11, column 1: the indentation breaks here, or a [ or { before this place is not closed'],
    ['a tab', 'figure:\n\tgrounded: true', 'line 11, column 1: a tab cannot indent a line; use spaces'],
    ['a wrong value', 'breath: hodl', 'breath (line 10): there is no "hodl" here'],
    ['half a character', 'description: "\\ud800"', 'description (line 10): this holds one half of a character'],
  ])('with %s in the second document has the first and the third', async (_what, line, start) => {
    const { documents, problems: [problem, ...others] } = await readBundle(`${PALM}---\n${POSE}${line}\n---\n${PALM.replace('palm', 'crow')}`);
    expect(documents.map(({ id }) => id)).toEqual(['palm', 'crow']);
    expect(others).toEqual([]);
    expect(problem?.message.slice(0, 12 + start.length)).toBe(`document 2, ${start}`);
  });

  it('is cut only where a line starts with ---', async () => {
    const inside = `${POSE}description: |\n  One\n  ---\n  Two\ntranslation: "a\u2028---"\n`;
    expect((await readBundle(inside)).documents).toMatchObject([{ description: 'One\n---\nTwo\n', translation: 'a\u2028---' }]);
    // YAML ends a document here, also in the middle of a text, so nobody can read this in another way.
    expect(await messages(`${POSE}description: |\n  One\n---\nTwo\n`)).toEqual(['document 2, line 8, column 1: a document is a map of keys and values, and this is none']);
  });

  it.each([
    ['a comment and a line --- first', `# My poses\n%YAML 1.2\n---\n${POSE}--- # the next one\n${PALM}`],
    ['the line ends of Windows', `${POSE}---\n${PALM}`.replaceAll('\n', '\r\n')],
    ['a byte order mark', `\uFEFF---\n${POSE}---\n${PALM}`],
  ])('may have %s', async (_what, text) => {
    const bundle = await readBundle(text);
    expect(bundle.problems).toEqual([]);
    expect(ids(bundle)).toEqual(['tree', 'palm']);
  });

  it.each([
    ['', ['the text is empty']],
    [`${POSE}---\n`, ['document 2, line 5, column 1: the text is empty']],
    [`${POSE}...\n${PALM}`, ['line 6, column 1: another document starts here, and only one can be read; for a file with several, each after a line "---", there is readBundle']],
    [`${POSE}---\n${PALM.replace('3', '2')}`, ['document 2, asanakit (line 6): this document is format 2, this asanakit reads format 3']],
  ])('%j has a problem with a place', async (text, problems) => expect(await messages(text)).toEqual(problems));

  it('is refused as a whole, once, when its first document has another format', async () => {
    const { documents, problems } = await readBundle(`${POSE}---\n${PALM}`.replaceAll('asanakit: 3', 'asanakit: 4'));
    expect(documents).toEqual([]);
    expect(problems.map(({ message }) => message)).toEqual(['asanakit (line 1): this file is format 4, this asanakit reads format 3']);
  });

  it('has each kind and id once when nothing lists its documents', async () => {
    const bundle = await read([OLD, sheet('tree'), LOW, NOW]);
    expect(bundle.documents).toMatchObject([OLD, sheet('tree'), LOW]);
    expect(bundle.problems.map(({ message }) => message)).toEqual(['document 4, id (line 23): the pose "tree" is in this file already, as document 1; keep one of them']);
  });

  it('with one document reads like that document alone', async () => {
    expect(await readBundle(POSE)).toEqual({ documents: [parsePose(POSE)], carried: new Map(), problems: [] });
    expect(await messages(`${POSE}breath: hodl\n`)).toEqual([expect.stringMatching(/^breath \(line 5\)/)]);
  });
});

describe('a backup', () => {
  const ITEMS: BackupSpecInput['items'] = [{ kind: 'pose', id: 'tree', hash: NOW_HASH, earlier: [OLD_HASH] }, { kind: 'pose', id: 'low-tree', hash: LOW_HASH }];

  it('tells a pose of the teacher from the old version that a variation needs', async () => {
    for (const documents of [[NOW, LOW, OLD], [OLD, LOW, NOW]]) {
      const bundle = await read([backup(ITEMS), ...documents]);
      expect(bundle.problems).toEqual([]);
      expect(bundle.header).toMatchObject({ kind: 'backup', date: '2026-12-25', items: [{ earlier: [OLD_HASH] }, { earlier: [] }] });
      expect(bundle.documents.map((document) => 'description' in document && document.description).filter((text) => text === 'As it was')).toEqual([]);
      expect(ids(bundle).toSorted()).toEqual(['low-tree', 'tree']);
      expect([...bundle.carried]).toEqual([[OLD_HASH, parsePose(serializeDocument(OLD))]]);
    }
  });

  it('keeps the base of a variation whose original is gone, and of one inside a sheet', async () => {
    const mixed = sheet('mixed', { sections: [{ name: 'A', steps: [{ pose: 'low-tree' }] }], poses: [{ id: 'low-tree', name: 'Name of low-tree', extends: { id: 'tree', hash: OLD_HASH }, breath: 'hold' }] });
    const hash = await contentHash({ ...mixed, poses: [{ id: 'low-tree', hash: LOW_HASH }] });
    const bundle = await read([backup([{ kind: 'sheet', id: 'mixed', hash }]), mixed, OLD]);
    expect(bundle.problems).toEqual([]);
    expect(ids(bundle)).toEqual(['mixed']);
    expect([...bundle.carried.keys()]).toEqual([OLD_HASH]);
    const alone = await readBundle(writeBundle([backup([{ kind: 'sheet', id: 'mixed', hash }]), mixed]));
    expect(alone.problems.map(({ code }) => code)).toEqual(['base-not-in-file']);
    const within = { ...mixed, poses: [...mixed.poses ?? [], OLD] };
    expect((await read([backup([{ kind: 'sheet', id: 'mixed', hash }]), within])).problems).toEqual([]);
  });

  it('may hold collections', async () => {
    const training = collection([{ kind: 'pose', id: 'gone' }]);
    const bundle = await read([backup([{ kind: 'collection', id: 'training', hash: await contentHash(training) }]), training]);
    expect(bundle.problems).toEqual([]);
    expect(ids(bundle)).toEqual(['training']);
  });

  it('says when a document of its list is not in the file, as after half a download', async () => {
    const { problems } = await read([backup(ITEMS), NOW]);
    expect(problems.map(({ message }) => message)).toEqual(['document 1, items.1 (line 6): the pose "low-tree" is not in this file']);
    expect((await read([backup(ITEMS), OLD, LOW])).problems.map(({ code, path }) => [code, path])).toEqual([['document-missing', ['items', 0]]]);
  });

  it('says when a document was changed, and still gives it', async () => {
    const bundle = await read([backup(ITEMS), pose('tree', { description: 'Edited' }), LOW, OLD]);
    expect(bundle.documents).toMatchObject([{ description: 'Edited' }, { id: 'low-tree' }]);
    expect(bundle.problems.map(({ message }) => message)).toEqual([
      expect.stringMatching(/^document 1, items\.0\.hash \(line 5\): the pose "tree" in this file is not the one that was put in: its hash is sha256:/),
    ]);
  });

  it('has one problem for a damaged document, not another one for the list or for a base', async () => {
    const [, , low = '', ...rest] = writeBundle([backup(ITEMS), NOW, LOW, OLD]).split('---\n');
    const bundle = await readBundle([writeBundle([backup(ITEMS), NOW]), low.replace('hold', 'hodl'), ...rest].join('---\n'));
    expect(bundle.problems.map(({ code, document }) => [code, document])).toEqual([['unknown-word', 3]]);
    expect(bundle.documents).toMatchObject([NOW]);
    expect([...bundle.carried.keys()]).toEqual([OLD_HASH]);
  });

  it('never takes the old version for the present one that is damaged', async () => {
    const text = writeBundle([backup(ITEMS), NOW, LOW, OLD]).replace('description: As it is', 'descripton: As it is');
    const bundle = await readBundle(text);
    expect(ids(bundle)).toEqual(['low-tree']);
    expect(bundle.problems.map(({ code }) => code)).toEqual(['unknown-key']);
  });

  it('must hold the base of every variation, and gives the variation without it', async () => {
    const bundle = await read([backup(ITEMS), NOW, LOW]);
    expect(ids(bundle)).toEqual(['tree', 'low-tree']);
    expect(bundle.problems.map(({ message }) => message)).toEqual([
      'document 3, extends (line 18): the "tree" this was made from is not in this file, and a backup must hold it in exactly that version',
    ]);
    const unpinned = variationOf('low-tree', 'tree');
    expect((await read([backup(ITEMS), NOW, unpinned])).problems.map(({ message }) => message)).toEqual([
      'document 3, extends (line 18): a variation in a backup must say with a hash which exact "tree" it was made from',
    ]);
  });

  it('gives a document that the list forgot, but not a second one with the same id', async () => {
    const bundle = await read([backup(ITEMS), NOW, LOW, OLD, pose('palm'), pose('tree', { description: 'Third' })]);
    expect(ids(bundle)).toEqual(['tree', 'low-tree', 'palm']);
    expect(bundle.problems.map(({ message }) => message.replace(/ \(line \d+\)/, ''))).toEqual([
      'document 5, id: the pose "palm" is not in the list "items" at the start of the file',
      'document 6, id: the pose "tree" is in this file already, as document 2; keep one of them',
    ]);
  });

  it('with a damaged list gives every document, because nobody knows what only came along', async () => {
    const text = writeBundle([backup(ITEMS), NOW, LOW, OLD]);
    for (const broken of [text.replace('date:', 'dat:'), text.replace('kind: backup', 'kind: "backup')]) {
      const bundle = await readBundle(broken);
      expect(bundle.header).toBeUndefined();
      expect(ids(bundle)).toEqual(['tree', 'low-tree', 'tree']);
      expect(new Set(bundle.problems.map(({ document }) => document))).toEqual(new Set([1]));
    }
  });

  it('stands at the start and nowhere else', async () => {
    const text = `${POSE}---\n${serializeDocument(backup([]))}---\n${serializeDocument(collection([]))}`;
    expect(await messages(text)).toEqual([
      'document 2, kind (line 7): a backup must be the first document of its file',
      'document 3, kind (line 12): a collection must be the first document of its file',
    ]);
    expect(() => writeBundle([NOW, backup([])])).toThrow('a backup must be the first document of its file');
    expect(() => writeBundle([collection([]), collection([])])).toThrow('a collection must be the first document of its file');
  });
});

describe('a shared collection', () => {
  it('holds what it lists, and the old version of a pose beside the present one', async () => {
    const items: CollectionSpecInput['items'] = [{ kind: 'pose', id: 'low-tree' }, { kind: 'pose', id: 'tree', hash: NOW_HASH }];
    const bundle = await read([collection(items), LOW, NOW, OLD]);
    expect(bundle.problems).toEqual([]);
    expect(bundle.header).toMatchObject({ kind: 'collection', items });
    expect(ids(bundle)).toEqual(['low-tree', 'tree']);
    expect([...bundle.carried.keys()]).toEqual([OLD_HASH]);
  });

  it('must say which version it means when there are two', async () => {
    const bundle = await read([collection([{ kind: 'pose', id: 'tree' }, { kind: 'pose', id: 'low-tree' }]), OLD, LOW, NOW]);
    expect(bundle.documents).toMatchObject([LOW, NOW]);
    expect(bundle.problems.map(({ message }) => message)).toEqual([
      'document 1, items.0 (line 6): this file has several versions of the pose "tree"; say which one is meant with its hash',
    ]);
  });

  it('may name by hash what is found elsewhere, and only by hash', async () => {
    expect((await read([collection([{ kind: 'pose', id: 'tree', hash: OTHER_HASH }]), LOW, OLD])).problems.map(({ code, path }) => [code, path]))
      .toEqual([['document-not-listed', ['id']]]);
    expect(await messages(serializeDocument(collection([{ kind: 'pose', id: 'tree' }])))).toEqual(['items.0 (line 6): the pose "tree" is not in this file']);
  });

  it('may hold a sheet whose hash hangs on a pose that is elsewhere', async () => {
    const steps = [{ name: 'A', steps: [{ pose: 'low-tree' }] }];
    const open = sheet('monday', { sections: steps, poses: [{ id: 'low-tree', name: 'L', extends: { id: 'tree', hash: OTHER_HASH } }] });
    const loose = sheet('friday', { sections: steps, poses: [{ id: 'low-tree' }] });
    const bundle = await read([collection([{ kind: 'sheet', id: 'monday', hash: OTHER_HASH }, { kind: 'sheet', id: 'friday', hash: OTHER_HASH }]), open, loose]);
    expect(bundle.problems).toEqual([]);
    expect(ids(bundle)).toEqual(['monday', 'friday']);
  });

  it('has a hash of its content, without its history', async () => {
    const training = collection([{ kind: 'pose', id: 'tree' }]);
    expect(await contentHash({ ...training, updated: '2026-12-25', by: 'A' })).toBe(await contentHash(training));
    expect(await contentHash(collection([{ kind: 'pose', id: 'tree', hash: NOW_HASH }]))).not.toBe(await contentHash(training));
  });
});

/** Every text that could look like the end of a document, in every place of a document that holds free text. */
it.each(['---', 'a\n---\nb', '---\n', '\n---\n\n', '  ---\n---', 'a\n...\nb', '--- # x', "'---", '"\n---\n"', '\t---\n\t', 'a\r\n---\r\nb', '%YAML 1.1\n---'])(
  'the text %j stays in its document', async (words) => {
    const documents = [
      { ...collection([{ kind: 'pose', id: 'a' }, { kind: 'sheet', id: 'b' }]), description: words },
      pose('a', { name: words, description: words, cues: [words, words], 'x-a': { deep: [words] } } as Partial<PoseSpecInput>),
      sheet('b', { footer: words, sections: [{ name: words, steps: [{ pose: 'a', note: words }] }], poses: [{ id: 'a', name: words }] }),
    ] as const;
    const text = writeBundle(documents);
    const { header, documents: found, problems } = await readBundle(text);
    expect(problems).toEqual([]);
    expect(header).toMatchObject({ description: words });
    expect(found).toMatchObject([{ name: words, cues: [words, words], 'x-a': { deep: [words] } }, parseSheet(serializeDocument(documents[2]))]);
    expect(writeBundle([documents[0], ...found])).toBe(text);
  },
);
