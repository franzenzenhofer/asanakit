import { contentHash, parsePose, writeBundle, parseDocument, type AnyDocumentInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { libraryHash, manyTexts, mixedSheetText, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { earlierOf, readSeveral, type SeveralDocuments } from './received-file.js';
import { receive } from './received.js';

const TREE = poseText('tree', 'Tree');
const PALM = poseText('palm', 'Palm');
const FORMER = poseText('tree', 'Tree', 30);
const hashOf = (text: string): Promise<`sha256:${string}`> => contentHash(parsePose(text));
const file = (...texts: readonly string[]): string => texts.join('---\n');
const collection = (items: string): string => `asanakit: 3\nkind: collection\nid: course\nname: Course\nitems: [${items}]\n`;

const read = async (text: string): Promise<SeveralDocuments> => {
  const reading = await readSeveral(text);
  if (reading === 'one-document' || 'fault' in reading) throw new Error(JSON.stringify(reading));
  return reading;
};

describe('a file', () => {
  it('with one document is nothing but that document', async () => {
    expect(await readSeveral(TREE)).toBe('one-document');
  });

  it('gives every document, with the text that says it', async () => {
    const { documents, problems, backupFrom } = await read(file(TREE, PALM, mixedSheetText({ pin: await libraryHash('tadasana'), base: await hashOf(TREE) })));
    expect(documents.map(({ kind, id, name }) => [kind, id, name])).toEqual([['pose', 'tree', 'Tree'], ['pose', 'palm', 'Palm'], ['sheet', 'mixed', 'Mixed']]);
    expect([problems, backupFrom]).toEqual([[], undefined]);
    expect(await hashOf(documents[0]?.text ?? '')).toBe(await hashOf(TREE));
  });

  it('that is a collection gives it with what is in it', async () => {
    const { documents, problems } = await read(file(collection('{ kind: pose, id: tree }'), TREE));
    expect(documents.map(({ kind, id, name }) => [kind, id, name])).toEqual([['collection', 'course', 'Course'], ['pose', 'tree', 'Tree']]);
    expect(problems).toEqual([]);
  });

  it('that is a collection names what is in it without a version, and by a version what is not', async () => {
    const elsewhere = `sha256:${'0'.repeat(64)}`;
    const { documents: [course] } = await read(file(collection(`{ kind: pose, id: tree, hash: "${await hashOf(TREE)}" }, { kind: pose, id: palm, hash: "${elsewhere}" }`), TREE));
    expect(parseDocument(course?.text ?? '', 'c', ['collection']).items).toEqual([{ kind: 'pose', id: 'tree' }, { kind: 'pose', id: 'palm', hash: elsewhere }]);
  });

  it('that is a collection still says which version it means when the file has another one, and tells that', async () => {
    const pinned = collection(`{ kind: pose, id: tree, hash: "${await hashOf(FORMER)}" }`);
    const { documents: [course, tree], problems } = await read(file(pinned, TREE));
    expect(parseDocument(course?.text ?? '', 'c', ['collection']).items).toEqual([{ kind: 'pose', id: 'tree', hash: await hashOf(FORMER) }]);
    expect(tree).toMatchObject({ id: 'tree' });
    expect(problems).toMatchObject([{ code: 'document-changed', id: 'tree' }]);
  });

  it('that is a collection keeps the version of what nobody can compare here', async () => {
    const low = variationText('low', 'Low tree', { base: 'tadasana', hash: await libraryHash('tadasana') });
    const { documents: [course] } = await read(file(collection(`{ kind: pose, id: low, hash: "${await hashOf(FORMER)}" }`), low));
    expect(parseDocument(course?.text ?? '', 'c', ['collection']).items).toEqual([{ kind: 'pose', id: 'low', hash: await hashOf(FORMER) }]);
  });

  it('that is a backup says when it was made and what each object was before', async () => {
    const items = `[{ kind: pose, id: tree, hash: "${await hashOf(TREE)}", earlier: ["${await hashOf(FORMER)}"] }, { kind: collection, id: course, hash: "${await contentHash(parseDocument(collection(''), 'c', ['collection']))}" }]`;
    const { documents, backupFrom, problems } = await read(file(`asanakit: 3\nkind: backup\ndate: 2026-12-03\nitems: ${items}\n`, TREE, collection('')));
    expect([backupFrom, problems]).toEqual(['2026-12-03', []]);
    expect(documents).toMatchObject([
      { id: 'tree', earlierHashes: [await hashOf(FORMER)], origin: 'made-here' }, { kind: 'collection', id: 'course', earlierHashes: [], origin: 'made-here' },
    ]);
  });

  it('that is a backup knows the history of a document only as long as that is the one its list means', async () => {
    const items = `[{ kind: pose, id: tree, hash: "${await hashOf(TREE)}", earlier: ["${await hashOf(FORMER)}"] }]`;
    const changed = poseText('tree', 'Tree', 60);
    const { documents: [tree], problems } = await read(file(`asanakit: 3\nkind: backup\ndate: 2026-12-03\nitems: ${items}\n`, changed));
    if (tree === undefined) throw new Error('no document');
    expect(problems).toMatchObject([{ code: 'document-changed' }]);
    expect(earlierOf(tree, await hashOf(changed))).toEqual([]);
    expect(earlierOf(tree, await hashOf(TREE))).toEqual([await hashOf(FORMER)]);
  });

  it('that is a backup may list a document without a history', async () => {
    const items = `[{ kind: pose, id: tree, hash: "${await hashOf(TREE)}" }]`;
    const { documents, problems } = await read(file(`asanakit: 3\nkind: backup\ndate: 2026-12-03\nitems: ${items}\n`, TREE));
    expect(documents).toMatchObject([{ id: 'tree', earlierHashes: [], listedHash: await hashOf(TREE) }]);
    expect(problems).toEqual([]);
  });

  it('gives an object of a backup that its list forgot', async () => {
    const { documents, problems } = await read(file('asanakit: 3\nkind: backup\ndate: 2026-12-03\nitems: []\n', TREE));
    expect(documents).toMatchObject([{ id: 'tree', earlierHashes: [] }]);
    expect(problems).toMatchObject([{ code: 'document-not-listed' }]);
  });

  it('finds the exact asana a variation was made from, also when the file has a later one with that id', async () => {
    const low = variationText('low', 'Low tree', { base: 'tree', hash: await hashOf(FORMER) });
    const { documents, places } = await read(file(collection('{ kind: pose, id: tree }, { kind: pose, id: low }'), TREE, low, FORMER));
    expect(documents.map(({ id }) => id)).toEqual(['course', 'tree', 'low']);
    const received = await receive(documents[2]?.text ?? '', undefined, places);
    if ('fault' in received) throw new Error(received.fault.code);
    expect(await hashOf(received.source.base ?? '')).toBe(await hashOf(FORMER));
  });

  it('gives a sheet the asanas that it only names, because it leaves the file', async () => {
    const [tree, other] = [await hashOf(TREE), `sha256:${'0'.repeat(64)}`];
    const sheet = sheetText('monday', 'Monday', []).replace('poses: []', `poses: [{ id: tree, hash: "${tree}" }, { id: warrior, hash: "${other}" }]`);
    const { documents } = await read(file(TREE, sheet));
    expect(parseDocument(documents[1]?.text ?? '', 'sheet', ['sheet']).poses).toMatchObject([{ id: 'tree', name: 'Tree' }, { id: 'warrior', hash: other }]);
  });

  it('gives what can be read beside something damaged, and says what is wrong', async () => {
    const { documents, problems } = await read(file(TREE, 'asanakit: 3\nkind: pose\nid: palm\n'));
    expect(documents.map(({ id }) => id)).toEqual(['tree']);
    expect(problems).toMatchObject([{ document: 2 }]);
  });

  it.each([
    ['nothing in it can be read', 'hello', 'no-map'],
    ['any of it is in another version', file(TREE, 'asanakit: 2\nkind: pose\nid: palm\nname: Palm\n'), 'wrong-version'],
    ['any of it says another version in quotes and breaks off', file(TREE, 'asanakit: "2"\nkind: pose\nfigure: [\n'), 'wrong-version'],
    ['any of it says another version in quotes', file(TREE, 'asanakit: "2"\nkind: pose\nid: palm\nname: Palm\n'), 'wrong-version'],
  ])('is refused as a whole when %s', async (_, text, code) => {
    expect(await readSeveral(text)).toMatchObject({ fault: { code: 'format', problems: [{ code }] } });
  });

  it('may be the work of years', async () => {
    const all = manyTexts().map((text): AnyDocumentInput => parseDocument(text, 'document', ['pose', 'sheet']));
    const { documents, problems } = await read(writeBundle(all));
    expect([documents.length, problems.length]).toEqual([200, 0]);
  });
});
