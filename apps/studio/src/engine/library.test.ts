import { contentHash } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { ownCopy } from '../remix/copy.js';
import { readDocument } from './documents.js';
import { drawableSheet } from './drawable-sheet.js';
import { identify } from './identity.js';
import { bundledLibrary, libraryPoses, librarySheet } from './library.js';
import { readWork } from './work.js';

describe('the bundled asanas', () => {
  it('each come with the hash of their content', async () => {
    const poses = await libraryPoses();
    expect(poses.length).toBeGreaterThan(100);
    expect(new Set(poses.map(({ hash }) => hash)).size).toBe(poses.length);
    for (const { pose, hash } of poses) expect(hash).toBe(await contentHash(pose));
  });

  it('are read once', () => {
    expect(libraryPoses()).toBe(libraryPoses());
  });
});

describe('a bundled sheet', () => {
  it('can be copied and drawn, and names every asana by its hash', async () => {
    const ids = [...bundledLibrary().sheets.keys()];
    expect(ids.length).toBeGreaterThan(3);
    for (const id of ids) {
      const source = await librarySheet(id);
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

  it('only names its asanas, all of them of the library', () => {
    const { poses, sheetsAsWritten } = bundledLibrary();
    for (const { value: sheet } of sheetsAsWritten.values()) {
      expect(sheet.poses).toEqual(sheet.poses.map(({ id }) => ({ id })));
      expect(sheet.poses.filter(({ id }) => !poses.has(id))).toEqual([]);
    }
  });

  it('that nobody made is none', async () => {
    expect(await librarySheet('monday')).toBeUndefined();
  });
});
