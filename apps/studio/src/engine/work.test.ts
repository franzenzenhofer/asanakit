import { describe, expect, it } from 'vitest';
import { contentHash, parseAuthoredPose, parseAuthoredSheet, parsePose, serializePose } from '@franzenzenhofer/asanakit-engine';
import { asanaHash, bundledText, libraryHash, mixedSheetText, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { readDocument, type KeptDocument } from './documents.js';
import { identify } from './identity.js';
import { entryOf, forkWork, readWork, variationOf, writeWork, sourceOf } from './work.js';

const TREE = poseText('tree', 'Tree', 10);
const treeHash = await contentHash(parsePose(TREE));
const LOW = variationText('tree-low', 'Low tree', { base: 'tree', hash: treeHash });

describe('opening', () => {
  it('gives an asana as its author wrote it, without defaults', async () => {
    const { document, text, base } = await readWork('pose', { text: TREE });
    expect(document).toEqual(parseAuthoredPose(TREE));
    expect([text, base]).toEqual([TREE, undefined]);
  });

  it('gives a variation written out whole, with its base', async () => {
    const { document, base } = await readWork('pose', { text: LOW, base: TREE });
    expect(document).toMatchObject({ id: 'tree-low', name: 'Low tree', difficulty: 1, figure: { joints: { shinL: 10 } } });
    expect(document).not.toHaveProperty('extends');
    expect(base).toEqual({ text: TREE, pose: parseAuthoredPose(TREE), hash: treeHash, named: { id: 'tree', hash: treeHash } });
  });

  it('gives a sheet', async () => {
    const text = sheetText('monday', 'Monday', ['tree', 'warrior']);
    expect((await readWork('sheet', { text })).document).toEqual(parseAuthoredSheet(text));
  });

  it('of a variation without its base is a mistake of the program', async () => {
    await expect(readWork('pose', { text: LOW })).rejects.toThrow('"tree-low" needs the text of its base "tree"');
  });
});

describe('writing', () => {
  it('says of a variation only what differs, and always names the exact base', async () => {
    const unpinned = variationText('tree-low', 'Low tree', { base: 'tree' });
    const { document, base } = await readWork('pose', { text: unpinned, base: TREE });
    const bent = { ...document, figure: { joints: { shinL: 40 } } };
    expect(writeWork(document, base)).toBe(LOW);
    expect(writeWork(bent, base)).toBe(`${LOW}figure:\n  joints:\n    shinL: 40\n`);
  });

  it('of a variation keeps what other programs wrote beside the name of its base', async () => {
    const marked = LOW.replace(`hash: ${treeHash}\n`, `hash: ${treeHash}\n  x-label: marker\n`);
    const work = await readWork('pose', { text: marked, base: TREE });
    expect(writeWork({ ...work.document, name: 'Lower tree' }, work.base)).toBe(marked.replace('Low tree', 'Lower tree'));
    expect((await forkWork(work, { id: 'copy', name: 'Copy' })).text).toContain('x-label: marker');
    expect(entryOf(work.document, work.base)).toMatchObject({ extends: { id: 'tree', hash: treeHash, 'x-label': 'marker' } });
    expect(entryOf(work.document)).toBe(work.document);
  });

  it('of a whole asana and of a sheet is the text of the engine', async () => {
    const sheet = await readWork('sheet', { text: sheetText('monday', 'Monday', ['tree', 'warrior']) });
    expect(writeWork(sheet.document)).toContain('name: Monday\n');
    expect(writeWork(parseAuthoredPose(TREE))).toBe(serializePose(parseAuthoredPose(TREE)));
  });
});

describe('a variation of a whole asana', () => {
  it('has no differences and no trail, because its base says where it is from', async () => {
    const made = await variationOf(await readWork('pose', { text: bundledText('tadasana') }), { id: 'mine-k7q2m', name: 'My mountain' });
    const reading = readDocument(made.text);
    expect(reading).toEqual({
      document: { asanakit: 4, kind: 'pose', id: 'mine-k7q2m', name: 'My mountain', extends: { id: 'tadasana', hash: await libraryHash('tadasana') } },
    });
    expect(made.base?.text).toBe(bundledText('tadasana'));
    expect(writeWork(made.document, made.base)).toBe(made.text);
  });

  it('keeps the older entries of the trail', async () => {
    const older = { id: 'palm', name: 'Palm', hash: treeHash };
    const parent = serializePose({ ...parseAuthoredPose(TREE), by: 'Maria', derivedFrom: [older] });
    const { document } = await variationOf(await readWork('pose', { text: parent }), { id: 'mine', name: 'Mine' });
    expect(document.derivedFrom).toEqual([{ id: 'tree', name: 'Tree', hash: treeHash, by: 'Maria' }, older]);
    expect(document).not.toHaveProperty('by');
  });
});

describe('a copy in the same form', () => {
  const COPY = { id: 'copy', name: 'Copy' };

  it('of a variation is made from the same base and names its parent', async () => {
    const parent = await readWork('pose', { text: LOW, base: TREE });
    const copy = await forkWork(parent, COPY);
    expect(copy.base).toBe(parent.base);
    expect(copy.document).toEqual({ ...parent.document, ...COPY, derivedFrom: [{ id: 'tree-low', name: 'Low tree', hash: await contentHash(parent.document) }] });
    expect(copy.text).toContain(`extends:\n  id: tree\n  hash: ${treeHash}\n`);
  });

  it('of a whole asana and of a sheet is whole', async () => {
    const pose = await forkWork(await readWork('pose', { text: TREE }), COPY);
    expect([pose.document.derivedFrom?.[0]?.id, pose.base]).toEqual(['tree', undefined]);
    const sheet = await forkWork(await readWork('sheet', { text: sheetText('monday', 'Monday', ['tree', 'warrior']) }), COPY);
    expect(sheet.document.derivedFrom?.map(({ id }) => id)).toEqual(['monday']);
    expect(parseAuthoredSheet(sheet.text)).toEqual(sheet.document);
  });
});

describe('a copy of a sheet with a pin and a variation', () => {
  const source = async (): Promise<{ readonly text: string; readonly bases: readonly string[] }> =>
    ({ text: mixedSheetText({ pin: await libraryHash('tadasana'), base: treeHash }), bases: [TREE] });

  it('keeps them as they are, brings the bases along, and names the parent by the hash the store has for it', async () => {
    const parent = await source();
    const work = await readWork('sheet', parent);
    const copy = await forkWork(work, { id: 'copy', name: 'Copy' });
    const { hash } = await identify((readDocument(parent.text) as { readonly document: KeptDocument }).document, [() => Promise.resolve(TREE)]) as { readonly hash: string };
    expect(copy.document).toEqual({ ...work.document, id: 'copy', name: 'Copy', derivedFrom: [{ id: 'mixed', name: 'Mixed', hash }] });
    expect(copy.bases).toEqual([TREE]);
    expect(readDocument(copy.text)).toMatchObject({ document: { poses: [{ id: 'tadasana' }, { id: 'palm' }, { id: 'tree-low', extends: { id: 'tree' } }] } });
  });

  it('without its bases is a mistake of the program', async () => {
    const { text } = await source();
    await expect(forkWork(await readWork('sheet', { text }), { id: 'copy', name: 'Copy' })).rejects.toThrow('the sheet "mixed" cannot be copied: base-missing');
  });
});

it('what the store needs of an open document is its text and the texts it was made from', async () => {
  const tree = { text: poseText('tree', 'Tree') };
  const low = { text: variationText('low', 'Low tree', { base: 'tadasana', hash: await libraryHash('tadasana') }), base: bundledText('tadasana') };
  const sheet = { text: mixedSheetText({ pin: await libraryHash('tadasana'), base: await asanaHash(tree.text) }), bases: [tree.text] };
  expect(sourceOf(await readWork('pose', tree))).toEqual(tree);
  expect(sourceOf(await readWork('pose', low))).toEqual(low);
  expect(sourceOf(await readWork('sheet', sheet))).toEqual(sheet);
});
