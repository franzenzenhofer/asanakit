import { describe, expect, it } from 'vitest';
import { asanaHash, bundledText, libraryHash, mixedSheetText, poseText, sheetText } from '../../tests/store-documents.js';
import { differencesBetween } from '../engine/differences.js';
import { readDocument } from '../engine/documents.js';
import { forkWork, readWork, sourceOf, variationOf, writeWork } from '../engine/work.js';
import { goneBack } from './go-back.js';

const MOUNTAIN = await readWork('pose', { text: bundledText('tadasana') });
const MOUNTAIN_HASH = `sha256:${'a'.repeat(64)}` as const;

describe('going back to the original', () => {
  it('takes every difference out of a variation, and leaves its name, its author and its trail', async () => {
    const first = await variationOf(MOUNTAIN, { id: 'first', name: 'First' });
    const copy = await forkWork(first, { id: 'mine', name: 'Mine' });
    const mine = { ...copy, document: { ...copy.document, by: 'Bea', difficulty: 4, cues: ['Breathe'], figure: { joints: { shinL: 40 } } } };
    const back = await goneBack(mine, MOUNTAIN);
    expect(readDocument(back.text)).toEqual({
      document: {
        asanakit: 3, kind: 'pose', id: 'mine', name: 'Mine', by: 'Bea',
        extends: { id: 'tadasana', hash: await libraryHash('tadasana') },
        derivedFrom: [{ id: 'first', name: 'First', hash: await asanaHash(writeWork(first.document)) }],
      },
    });
    expect(await differencesBetween({ text: writeWork(mine.document, mine.base), base: MOUNTAIN.text }, sourceOf(back))).not.toEqual([]);
    expect(await asanaHash(writeWork({ ...back.document, id: 'tadasana', name: MOUNTAIN.document.name }))).toBe(await libraryHash('tadasana'));
  });

  it('gives a whole asana what its parent says', async () => {
    const tree = await readWork('pose', { text: poseText('tree', 'Tree', 40) });
    const copy = await forkWork(tree, { id: 'mine', name: 'Mine' });
    const back = await goneBack({ ...copy, document: { ...copy.document, figure: {} } }, tree);
    expect(back.document).toMatchObject({ id: 'mine', name: 'Mine', figure: { joints: { shinL: 40 } }, derivedFrom: [{ id: 'tree' }] });
    expect(back.base).toBeUndefined();
  });

  it('gives a sheet the steps of its parent, with the bases of the variations in it', async () => {
    const pin = await libraryHash('tadasana');
    const bases = [bundledText('tadasana')];
    const text = mixedSheetText({ pin, base: pin }).replace('extends: { id: tree', 'extends: { id: tadasana');
    const mixed = await readWork('sheet', { text, bases });
    const copy = await forkWork(mixed, { id: 'mine', name: 'Mine' });
    const back = await goneBack({ ...copy, document: { ...copy.document, sections: [] } }, mixed);
    expect(back.document.sections).toEqual(mixed.document.sections);
    expect(back.document).toMatchObject({ id: 'mine', name: 'Mine', derivedFrom: [{ id: 'mixed', name: 'Mixed' }] });
    expect(back.bases).toEqual(bases);
  });

  it('keeps the trail as it is, whatever the original says of its own', async () => {
    const parent = await readWork('sheet', { text: sheetText('monday', 'Monday', ['tree', 'warrior']) });
    const mine = await forkWork(parent, { id: 'mine', name: 'Mine' });
    const later = { ...parent, document: { ...parent.document, derivedFrom: [{ id: 'other', name: 'Other', hash: MOUNTAIN_HASH }] } };
    expect((await goneBack(mine, later)).document.derivedFrom).toEqual(mine.document.derivedFrom);
  });
});
