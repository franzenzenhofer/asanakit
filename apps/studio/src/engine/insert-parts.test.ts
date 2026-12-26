import { carriedPoses, contentHash, parseAuthoredSheet, parsePose, serializeSheet, solvePose, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { openSite, olderTadasana } from '../../tests/site.js';
import { libraryHash, poseText } from '../../tests/store-documents.js';
import { drawableSheet } from './drawable-sheet.js';
import { insertParts, isMissingDrawing, isUntouched, openParts } from './insert-parts.js';
import { librarySheet } from './library.js';
import { emptySheet, type Source } from './work.js';
import { createVersions } from './versions.js';

const TREE = poseText('tree', 'Tree', 10);
const treeHash = await contentHash(parsePose(TREE));

const sheetOf = (id: string, name: string, sections: string, poses: string): string =>
  `asanakit: 3\nkind: sheet\nid: ${id}\nname: ${name}\nsections:\n${sections}poses:\n${poses}`;

const low = (thigh: number): string =>
  `  - { id: low, name: Low ${thigh}, extends: { id: tree, hash: ${treeHash} }, figure: { joints: { thighL: ${thigh} } } }\n`;

const TUESDAY: Source = { text: sheetOf('tuesday', 'Tuesday', '  - { name: Standing, steps: [{ pose: low }] }\n  - { name: Rest, steps: [] }\n', low(10)), bases: [TREE] };
const THURSDAY: Source = {
  text: sheetOf('thursday', 'Thursday slow', '  - { name: Hips, repeat: 2, steps: [{ pose: low, count: 5 }] }\n  - { name: "", steps: [] }\n  - { name: End, steps: [{ pose: tadasana }] }\n',
    `${low(40)}  - { id: tadasana, hash: ${await libraryHash('tadasana')} }\n`),
  bases: [TREE],
};

const sheetIn = ({ text }: Source): SheetSpecInput => parseAuthoredSheet(text);
const noSite = async () => createVersions((await openSite([])).load);

/** The solved figure of every step, whatever the id of its asana. */
const drawn = async (sheet: SheetSpecInput, bases: readonly string[]): Promise<unknown[]> => {
  const whole = await drawableSheet(sheet, bases, await noSite());
  if ('fault' in whole) throw new Error(whole.fault.code);
  const poseOf = carriedPoses(whole.sheet);
  return whole.sheet.sections.flatMap(({ steps }) => steps.map(({ pose }) => solvePose(parsePose(JSON.stringify({ ...poseOf(pose), asanakit: 3, kind: 'pose' })))));
};

describe('another sheet that something is taken from', () => {
  it('shows every section at its own number, also one that paper leaves out', async () => {
    const { sections } = await openParts(THURSDAY, await noSite());
    expect(sections.map(({ name, steps }) => [name, steps.map(({ words }) => words.name)])).toEqual([['Hips', ['Low 40']], ['', []], ['End', ['Mountain Pose']]]);
  });

  it('can be one of the Library', async () => {
    const { sections, bases } = await openParts(librarySheet('hatha-beginner') as Source, await noSite());
    expect(sections.length).toBeGreaterThan(3);
    expect(bases).toEqual([]);
  });
});

describe('inserting from it', () => {
  it('draws two asanas with one id as each of them was', async () => {
    const versions = await noSite();
    const from = await openParts(THURSDAY, versions);
    const merged = await insertParts(sheetIn(TUESDAY), { from, parts: [{ section: 0 }, { section: 1 }, { section: 2 }], at: 2, bases: [TREE] }, versions);
    expect(merged.sections?.map(({ name }) => name)).toEqual(['Standing', 'Rest', 'Hips', '', 'End']);
    expect(await drawn(merged, [TREE])).toEqual([...await drawn(sheetIn(TUESDAY), [TREE]), ...await drawn(sheetIn(THURSDAY), [TREE])]);
    expect(merged.sections?.[2]).toMatchObject({ repeat: 2, steps: [{ count: 5 }], derivedFrom: [{ id: 'thursday', name: 'Thursday slow' }] });
    expect(parseAuthoredSheet(serializeSheet(merged)).name).toBe('Tuesday');
  });

  it('goes to the end when the sheet has fewer sections than somebody saw', async () => {
    const versions = await noSite();
    const from = await openParts(THURSDAY, versions);
    const { sections } = await insertParts(sheetIn(TUESDAY), { from, parts: [{ section: 2 }], at: 9, bases: [TREE] }, versions);
    expect(sections?.map(({ name }) => name)).toEqual(['Standing', 'Rest', 'End']);
  });

  it('takes the place of the empty section that a new sheet has', async () => {
    const versions = await noSite();
    const { document } = emptySheet({ id: 'new', name: 'New', print: { style: 'stick' }, startSide: 'right' });
    expect([isUntouched(document), isUntouched({ ...document, sections: [] }), isUntouched({ asanakit: 3, kind: 'sheet', id: 'x', name: 'X' })]).toEqual([true, true, true]);
    expect([isUntouched(sheetIn(TUESDAY)), isUntouched({ ...document, sections: [{ name: 'My own words', steps: [] }] })]).toEqual([false, false]);
    const from = await openParts(THURSDAY, versions);
    const { sections } = await insertParts(document, { from, parts: [{ section: 0 }], at: 1, bases: [] }, versions);
    expect(sections?.map(({ name }) => name)).toEqual(['Hips']);
  });
});

describe('a drawing from before a change', () => {
  const pinned = (id: string, hash: string): Source => ({ text: sheetOf(id, id, '  - { name: A, steps: [{ pose: tadasana }] }\n', `  - { id: tadasana, hash: "${hash}" }\n`) });

  it('is fetched when the sheet has another one with its id, and both are kept', async () => {
    const older = await olderTadasana();
    const versions = createVersions((await openSite([older])).load);
    const from = await openParts(pinned('old', older.hash), versions);
    const now = sheetIn(pinned('now', await libraryHash('tadasana')));
    const { poses } = await insertParts(now, { from, parts: [{ section: 0 }], at: 1, bases: [] }, versions);
    expect(poses).toMatchObject([{ id: 'tadasana' }, { id: 'tadasana-2', figure: parsePose(older.text).figure, derivedFrom: [{ hash: older.hash }] }]);
  });

  it('that cannot be had is said, and another try can bring it', async () => {
    const older = await olderTadasana();
    const site = await openSite([older]);
    site.answerWith('Please log in');
    const versions = createVersions(site.load);
    const from = await openParts(pinned('old', older.hash), versions);
    expect(from.sections[0]?.steps[0]?.figure).toEqual({ missing: 'not-loaded' });
    const now = sheetIn(pinned('now', await libraryHash('tadasana')));
    const insertion = { from, parts: [{ section: 0 }], at: 1, bases: [] };
    const error = await insertParts(now, insertion, versions).catch((reason: unknown) => reason);
    expect(isMissingDrawing(error)).toBe(true);
    site.answerWith(undefined);
    expect((await insertParts(now, insertion, versions)).poses).toHaveLength(2);
  });

  it('is not needed where its id is free: the sheet names it as the other one did', async () => {
    const older = await olderTadasana();
    const versions = await noSite();
    const from = await openParts(pinned('old', older.hash), versions);
    const { poses } = await insertParts(sheetIn(TUESDAY), { from, parts: [{ section: 0 }], at: 0, bases: [TREE] }, versions);
    expect(poses?.[1]).toEqual({ id: 'tadasana', hash: older.hash });
  });

  it('another mistake is not taken for it', async () => {
    const versions = await noSite();
    const from = await openParts(THURSDAY, versions);
    const error = await insertParts(sheetIn(TUESDAY), { from, parts: [{ section: 7 }], at: 0, bases: [TREE] }, versions).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(RangeError);
    expect(isMissingDrawing(error)).toBe(false);
  });
});
