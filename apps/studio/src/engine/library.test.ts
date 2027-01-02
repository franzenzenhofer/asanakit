import { completePose, contentHash, isVariation, parseAnyPose, parsePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { libraryHash, poseText, variationText } from '../../tests/store-documents.js';
import { ownCopy } from '../remix/copy.js';
import { readDocument } from './documents.js';
import { drawableSheet } from './drawable-sheet.js';
import { identify } from './identity.js';
import { bundledLibrary, byTeaching, LIBRARY_FAMILIES, libraryAsana, libraryPose, libraryPoses, librarySheet } from './library.js';
import { readWork } from './work.js';

describe('the bundled asanas', () => {
  it('each come with the hash of their content', async () => {
    const poses = libraryPoses();
    expect(poses.length).toBeGreaterThan(100);
    expect(new Set(poses.map(({ hash }) => hash)).size).toBe(poses.length);
    for (const { pose, hash } of poses) expect(hash).toBe(await contentHash(pose));
  });

  it('are found by their ids', () => {
    expect(libraryPose('savasana')?.pose.name).toBe('Corpse Pose');
    expect(libraryPose('monday')).toBeUndefined();
  });

  it('are in families, the standing ones first and none of them empty', () => {
    expect(LIBRARY_FAMILIES[0]).toBe('standing');
    for (const { pose } of libraryPoses()) expect(LIBRARY_FAMILIES).toContain(pose.family);
    for (const family of LIBRARY_FAMILIES) expect(libraryPoses().some(({ pose }) => pose.family === family)).toBe(true);
  });
});

describe('the order of the Library', () => {
  it('is that of the book inside a level, and what the book does not have comes after', () => {
    const asana = (difficulty: 1 | 2, ...references: readonly { readonly book: string; readonly plate?: number }[]) => ({ family: 'standing', difficulty, references: [...references] });
    const [none, second, first, other, harder] = [asana(1), asana(1, { book: 'Light on Yoga', plate: 2 }), asana(1, { book: 'Light on Yoga', plate: 1 }), asana(1, { book: 'Another Book', plate: 1 }), asana(2, { book: 'Light on Yoga', plate: 1 })];
    expect([harder, none, second, other, first].toSorted(byTeaching)).toEqual([first, second, none, other, harder]);
  });

  it('goes by family, and the easy ones come first in each', () => {
    const places = libraryPoses().map(({ pose: { family = '', difficulty = NaN } }) => LIBRARY_FAMILIES.indexOf(family) * 10 + difficulty);
    expect(places).toEqual(places.toSorted((one, other) => one - other));
    expect(places[0]).toBe(1);
    expect(places).not.toContain(NaN);
  });
});

describe('a copy of a bundled asana', () => {
  const isBundledVariation = (id: string): boolean => {
    const written = bundledLibrary().posesAsWritten.get(id);
    return written !== undefined && isVariation(written);
  };

  it('says which exact asana it is made from, and no difference', async () => {
    for (const { pose: { id, name }, hash } of libraryPoses().filter(({ pose }) => !isBundledVariation(pose.id))) {
      const source = libraryAsana(id);
      if (source === undefined) throw new Error(id);
      const { document, text } = await ownCopy(await readWork('pose', source));
      expect(readDocument(text)).toEqual({
        document: { asanakit: 4, kind: 'pose', id: document.id, name, extends: { id, hash } },
      });
    }
  });

  it('of a bundled variation says the same difference from the same base, and which asana it was', async () => {
    const copied = libraryPoses().filter(({ pose }) => isBundledVariation(pose.id));
    expect(copied.length).toBeGreaterThan(0);
    for (const { pose: { id, name }, hash } of copied) {
      const { document, base, text } = await ownCopy(await readWork('pose', libraryAsana(id) ?? { text: '' }));
      expect(readDocument(text)).toMatchObject({ document: { extends: { id: base?.pose.id, hash: base?.hash }, derivedFrom: [{ id, name, hash }] } });
      expect(completePose(document).figure).toEqual(libraryPose(id)?.pose.figure);
    }
  });

  it('that is a variation itself brings the asana that it is made from', async () => {
    const [tree, low] = [parsePose(poseText('tree', 'Tree')), parseAnyPose(variationText('tree-low', 'Low tree', { base: 'tree' }))];
    const shelf = { posesAsWritten: new Map([tree, low].map((pose) => [pose.id, pose])) };
    const copy = await ownCopy(await readWork('pose', libraryAsana('tree-low', shelf) ?? { text: '' }));
    expect(copy.base?.hash).toBe(await contentHash(tree));
    expect(readDocument(copy.text)).toMatchObject({ document: { name: 'Low tree', extends: { id: 'tree', hash: await contentHash(tree) }, difficulty: 1 } });
  });

  it('that nobody made is none', async () => {
    expect(libraryAsana('monday')).toBeUndefined();
    expect(libraryPose('tadasana')?.hash).toBe(await libraryHash('tadasana'));
  });
});

describe('a bundled sheet', () => {
  it('can be copied and drawn, and names every asana by its hash', async () => {
    const ids = [...bundledLibrary().sheets.keys()];
    expect(ids.length).toBeGreaterThan(3);
    for (const id of ids) {
      const source = librarySheet(id);
      if (source === undefined) throw new Error(id);
      const original = readDocument(source.text);
      if ('fault' in original) throw new Error(original.fault.code);
      const { document } = await ownCopy(await readWork('sheet', source));
      const { hash } = await identify(original.document, []) as { readonly hash: string };
      expect(document.derivedFrom).toEqual([{ id, name: document.name, hash }]);
      expect(document.poses?.every((entry) => 'hash' in entry)).toBe(true);
      expect(await drawableSheet(document, [])).toMatchObject({ sheet: { id: document.id } });
    }
  });

  it('that nobody made is none', () => {
    expect(librarySheet('monday')).toBeUndefined();
  });
});
