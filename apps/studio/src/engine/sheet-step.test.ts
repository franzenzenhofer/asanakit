import { contentHash, parsePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { olderTadasana, openSite } from '../../tests/site.js';
import { bundledText, libraryHash, mixedSheetText, poseOf, poseText } from '../../tests/store-documents.js';
import { libraryAsana } from './library.js';
import { readSheet } from './sheet-reading.js';
import { openStep, type OpenStep } from './sheet-step.js';
import type { StepPlace } from './step-edits.js';
import { createVersions } from './versions.js';
import type { Source } from './work.js';

const TREE = poseText('tree', 'Tree', 10);
const pin = await libraryHash('tadasana');
const base = await contentHash(parsePose(TREE));
const NOBODY_HAS = `sha256:${'0'.repeat(64)}`;

const at = (section: number, step: number): StepPlace => ({ section, step });

const opened = async (sheet: Source, place: StepPlace, older: Parameters<typeof openSite>[0] = []): Promise<OpenStep | undefined> => {
  const reading = await readSheet(sheet, createVersions((await openSite(older)).load));
  return openStep(sheet, reading, place);
};

describe('the asana of a step, opened from its address', () => {
  it('is seen as the sheet shows it: its side, its camera and its style', async () => {
    const text = mixedSheetText({ pin, base }).replace('name: Mixed\n', 'name: Mixed\nprint: { style: blueprint }\n')
      .replace('      - pose: tadasana\n', '      - { pose: tadasana, camera: back, count: 3 }\n');
    const open = await opened({ text, bases: [TREE] }, at(0, 0));
    expect(open?.step).toMatchObject({ figure: { camera: 'back', style: 'blueprint' }, words: { hold: { breaths: 3 } } });
    expect(open?.source).toEqual(libraryAsana('tadasana'));
  });

  it('is there too when only the sheet has it', async () => {
    const sheet = { text: mixedSheetText({ pin, base }), bases: [TREE] };
    expect(poseOf((await opened(sheet, at(0, 1)))?.source?.text ?? '')).toMatchObject({ id: 'palm', name: 'Palm' });
    expect((await opened(sheet, at(0, 2)))?.source).toMatchObject({ base: TREE });
  });

  it('is the drawing that the sheet means, also when the Library has a newer one', async () => {
    const older = await olderTadasana();
    const open = await opened({ text: mixedSheetText({ pin: older.hash, base }), bases: [TREE] }, at(0, 0), [older]);
    expect(open?.step.figure).toMatchObject({ hash: older.hash });
    expect(poseOf(open?.source?.text ?? '')).toEqual(poseOf(older.text));
    expect(open?.source?.text).not.toBe(bundledText('tadasana'));
  });

  it('is counted as the sheet is written, also behind a section that is not shown', async () => {
    const text = mixedSheetText({ pin, base }).replace('  - name: Practice\n', '  - { name: "", steps: [] }\n  - name: Practice\n');
    expect((await opened({ text, bases: [TREE] }, at(1, 1)))?.step.words.name).toBe('Palm');
    expect(await opened({ text, bases: [TREE] }, at(0, 0))).toBeUndefined();
  });

  it('is missing when the sheet has no such step', async () => {
    const sheet = { text: mixedSheetText({ pin, base }), bases: [TREE] };
    expect(await opened(sheet, at(0, 3))).toBeUndefined();
    expect(await opened(sheet, at(1, 0))).toBeUndefined();
  });

  it('has nothing to save when nobody has its drawing, and says why', async () => {
    const open = await opened({ text: mixedSheetText({ pin: NOBODY_HAS, base }), bases: [TREE] }, at(0, 0));
    expect(open?.step.figure).toEqual({ missing: 'other-version' });
    expect(open?.source).toBeUndefined();
  });
});
