import { contentHash } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { ownCopy } from '../remix/copy.js';
import { readDocument } from './documents.js';
import { drawableSheet } from './drawable-sheet.js';
import { identify } from './identity.js';
import { bundledLibrary, LIBRARY_FAMILIES, libraryPose, libraryPoses, librarySheet } from './library.js';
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
  it('goes by family, and the easy ones come first in each', () => {
    const places = libraryPoses().map(({ pose: { family = '', difficulty = NaN } }) => LIBRARY_FAMILIES.indexOf(family) * 10 + difficulty);
    expect(places).toEqual(places.toSorted((one, other) => one - other));
    expect(places[0]).toBe(1);
    expect(places).not.toContain(NaN);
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
