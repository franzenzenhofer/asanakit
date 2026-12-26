import { files } from '@franzenzenhofer/asanakit-library';
import { describe, expect, it } from 'vitest';
import { poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { bundledLibrary } from './library.js';
import { openShelf } from './shelf.js';

const file = (name: string, text: string): { readonly path: string; readonly text: string } => ({ path: `any/${name}`, text });

describe('a shelf of files', () => {
  it('has every bundled asana and sheet exactly as the whole library has it', () => {
    const { poses, posesAsWritten, sheetsAsWritten } = bundledLibrary();
    const shelf = openShelf(files);
    for (const [id, pose] of poses) expect(shelf.poses.get(id)).toEqual(pose);
    for (const [id, pose] of posesAsWritten) expect(shelf.posesAsWritten.get(id)).toEqual(pose);
    for (const [id, { value }] of sheetsAsWritten) expect(shelf.sheetAsWritten(id)).toEqual(value);
  });

  it('puts a variation together with its base', () => {
    const shelf = openShelf([file('low.pose.yaml', variationText('low', 'Low tree', { base: 'tree' })), file('tree.pose.yaml', poseText('tree', 'Tree', 30))]);
    expect(shelf.poses.get('low')).toMatchObject({ id: 'low', name: 'Low tree', difficulty: 1, figure: { joints: { shinL: 30 } } });
    expect(shelf.posesAsWritten.get('low')).toHaveProperty('extends');
  });

  it('reads nothing but what it is asked for, and that once', () => {
    const shelf = openShelf([file('tree.pose.yaml', poseText('tree', 'Tree')), file('broken.pose.yaml', 'no asana'), file('a.sheet.yaml', sheetText('monday', 'Monday', ['tree', 'warrior']))]);
    expect(shelf.poses.get('tree')).toBe(shelf.poses.get('tree'));
    expect(shelf.sheetAsWritten('monday')?.name).toBe('Monday');
    expect(() => shelf.poses.get('broken')).toThrow();
  });

  it('knows what it has not', () => {
    const shelf = openShelf([file('tree.pose.yaml', poseText('tree', 'Tree'))]);
    expect([shelf.poses.has('tree'), shelf.poses.has('palm'), shelf.posesAsWritten.has('palm')]).toEqual([true, false, false]);
    expect([shelf.poses.get('palm'), shelf.sheetAsWritten('tree')]).toEqual([undefined, undefined]);
  });

  it('refuses a variation whose base it has not whole', () => {
    const low = file('low.pose.yaml', variationText('low', 'Low tree', { base: 'tree' }));
    expect(() => openShelf([low]).poses.get('low')).toThrow('the base "tree" of "low"');
    expect(() => openShelf([low, file('tree.pose.yaml', variationText('tree', 'Tree', { base: 'oak' }))]).poses.get('low')).toThrow('the base "tree" of "low"');
  });
});
