import { contentHash, parsePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { libraryHash, mixedSheetText, poseText } from '../../tests/store-documents.js';
import { librarySheet } from './library.js';
import { sheetCover } from './sheet-cover.js';

const TREE = poseText('tree', 'Tree', 10);
const pin = await libraryHash('tadasana');
const base = await contentHash(parsePose(TREE));

describe('the cover of a sheet', () => {
  it('is its first step, on the side the sheet starts with, from the camera of the step and in the style of the sheet', async () => {
    const text = mixedSheetText({ pin, base })
      .replace('sections:\n  - name: Practice\n    steps:\n', 'startSide: left\nprint: { style: blueprint }\nsections:\n  - { name: Empty, steps: [] }\n  - name: Practice\n    steps:\n      - { pose: palm, side: both, camera: back }\n')
      .replace('id: palm, name: Palm', 'id: palm, name: Palm, shows: right');
    expect(await sheetCover({ text, bases: [TREE] })).toMatchObject({ pose: { name: 'Palm', camera: 'back', shows: 'left' }, style: 'blueprint' });
  });

  it('needs only the asana of that step', async () => {
    const text = mixedSheetText({ pin, base });
    expect(await sheetCover({ text, bases: [] })).toMatchObject({ pose: { name: 'Mountain Pose' }, style: 'stick' });
  });

  it('can be a variation, with its base', async () => {
    const text = mixedSheetText({ pin, base }).replace('      - pose: tadasana\n      - pose: palm\n', '');
    expect(await sheetCover({ text, bases: [TREE] })).toMatchObject({ pose: { name: 'Low tree', figure: { joints: { shinL: 10 } } } });
  });

  it('is there for a bundled sheet', async () => {
    expect(await sheetCover(await librarySheet('hatha-beginner') ?? { text: '' })).toMatchObject({ pose: { id: 'sukhasana' } });
  });

  it('is asked for of a sheet only', async () => {
    await expect(sheetCover({ text: TREE })).rejects.toThrow('"tree" is no sheet');
  });

  it('says when there is no step, and when this device has not the drawing', async () => {
    expect(await sheetCover({ text: 'asanakit: 3\nkind: sheet\nid: new\nname: New\nsections: [{ name: Practice, steps: [] }]\n' })).toBe('empty');
    expect(await sheetCover({ text: mixedSheetText({ pin: base, base }), bases: [TREE] })).toBe('missing');
  });
});
