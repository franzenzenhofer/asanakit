import { contentHash, parsePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { libraryHash, mixedSheetText, poseText } from '../../tests/store-documents.js';
import { librarySheet } from './library.js';
import { sheetCover, sheetSample } from './sheet-cover.js';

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
    expect(await sheetCover(librarySheet('hatha-beginner') ?? { text: '' })).toMatchObject({ pose: { id: 'sukhasana' } });
  });

  it('is asked for of a sheet only', () => {
    expect(() => sheetCover({ text: TREE })).toThrow('"tree" is no sheet');
  });

  it('says when there is no step, and when this device has not the drawing', async () => {
    expect(await sheetCover({ text: 'asanakit: 4\nkind: sheet\nid: new\nname: New\nsections: [{ name: Practice, steps: [] }]\n' })).toBe('empty');
    expect(await sheetCover({ text: mixedSheetText({ pin: base, base }), bases: [TREE] })).toBe('missing');
  });
});

describe('the figures of a sheet', () => {
  it('are four from all over it, each asana once', async () => {
    const figures = await sheetSample(librarySheet('hatha-beginner') ?? { text: '' });
    expect(new Set(figures.map(({ pose }) => pose.id)).size).toBe(4);
  });

  it('are as many as there are, in their order, without one that cannot be drawn', async () => {
    const text = mixedSheetText({ pin, base });
    expect((await sheetSample({ text, bases: [TREE] })).map(({ pose }) => pose.name)).toEqual(['Mountain Pose', 'Palm', 'Low tree']);
    expect((await sheetSample({ text: mixedSheetText({ pin: base, base }), bases: [TREE] })).map(({ pose }) => pose.name)).toEqual(['Palm', 'Low tree']);
  });

  it('are none when it has no step', async () => {
    expect(await sheetSample({ text: 'asanakit: 4\nkind: sheet\nid: new\nname: New\nsections: [{ name: Practice, steps: [] }]\n' })).toEqual([]);
  });
});
