import { describe, expect, it } from 'vitest';
import type { PoseEntryInput, SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { olderAsana } from '../../tests/older-asana.js';
import { asanaHash, bundledText, libraryHash, poseOf, poseText } from '../../tests/store-documents.js';
import { libraryAsana, libraryPose } from './library.js';
import { alsoAt, asanaSource, entryAt, isOnlyHere, sheetStyle, showAsana } from './step-asana.js';
import { readWork, type Source } from './work.js';

const HASH = `sha256:${'a'.repeat(64)}` as const;
const pin = (id: string): PoseEntryInput => ({ id, hash: HASH });
const whole = (id: string): PoseEntryInput => ({ asanakit: 3, kind: 'pose', id, name: id });
const variation = (id: string, base: string): PoseEntryInput => ({ asanakit: 3, kind: 'pose', id, name: id, extends: { id: base, hash: HASH } });

/** The asanas of the first section, then those of the second. */
const sheetWith = (poses: readonly PoseEntryInput[], first: readonly string[], second: readonly string[] = []): SheetSpecInput => ({
  asanakit: 3, kind: 'sheet', id: 'flow', name: 'Flow', poses: [...poses],
  sections: [first, second].map((ids, index) => ({ name: `S${index}`, steps: ids.map((pose) => ({ pose, side: 'both' as const, label: 'Mine', count: 5 })) })),
});

const at = (section: number, step: number): { section: number; step: number } => ({ section, step });
const shown = ({ sections = [] }: SheetSpecInput): string[][] => sections.map(({ steps }) => steps.map(({ pose }) => pose));
const listed = ({ poses = [] }: SheetSpecInput): string[] => poses.map(({ id }) => id);

describe('the other steps with the asana of a step', () => {
  it('are found in every section', () => {
    expect(alsoAt(sheetWith([pin('tree'), pin('crow')], ['tree', 'crow', 'tree'], ['tree']), at(0, 0))).toEqual([at(0, 2), at(1, 0)]);
  });
});

describe('a changed asana', () => {
  it('is shown at the steps that are named, with all that was said about them, and the others stay', () => {
    const before = sheetWith([pin('tree')], ['tree', 'tree'], ['tree']);
    const after = showAsana(before, [at(0, 0), at(1, 0)], variation('low', 'tree'));
    expect(shown(after)).toEqual([['low', 'tree'], ['low']]);
    expect(after.sections?.[0]?.steps[0]).toEqual({ pose: 'low', side: 'both', label: 'Mine', count: 5 });
    expect(listed(after)).toEqual(['tree', 'low']);
    expect(shown(before)).toEqual([['tree', 'tree'], ['tree']]);
  });

  it('takes its own earlier state away, and touches no step that shows it already', () => {
    const before = showAsana(sheetWith([pin('tree'), pin('crow')], ['tree', 'crow']), [at(0, 0)], variation('low', 'tree'));
    const next = { ...variation('low', 'tree'), name: 'Lower' };
    const after = showAsana(before, [at(0, 0)], next);
    expect(after.poses).toEqual([pin('crow'), next]);
    expect(after.sections).toBe(before.sections);
  });

  it('lets the old one go with its last step, unless a variation in the sheet is made from it', () => {
    expect(listed(showAsana(sheetWith([pin('tree')], ['tree']), [at(0, 0)], variation('low', 'tree')))).toEqual(['low']);
    expect(listed(showAsana(sheetWith([whole('mine'), variation('soft', 'other')], ['mine', 'soft']), [at(0, 0)], variation('low', 'crow')))).toEqual(['soft', 'low']);
    expect(listed(showAsana(sheetWith([whole('mine')], ['mine']), [at(0, 0)], variation('low', 'mine')))).toEqual(['mine', 'low']);
  });

  it('leaves an asana alone that no step showed before either', () => {
    expect(listed(showAsana(sheetWith([pin('tree'), whole('kept')], ['tree']), [at(0, 0)], variation('low', 'tree')))).toEqual(['kept', 'low']);
  });

  it('can be taken from a step again', () => {
    const both = showAsana(sheetWith([pin('tree')], ['tree', 'tree']), [at(0, 0), at(0, 1)], variation('low', 'tree'));
    const one = showAsana(both, [at(0, 1)], pin('tree'));
    expect([shown(one)[0], listed(one)]).toEqual([['low', 'tree'], ['low', 'tree']]);
  });
});

describe('the asana of a step, to be opened for a change', () => {
  const sourceIn = (poses: readonly PoseEntryInput[], entry: PoseEntryInput, bases: readonly string[] = [], pose = poseOf(poseText('mine', 'Mine'))): Promise<Source> =>
    asanaSource(sheetWith(poses, [entry.id]), entry, { pose, bases });

  it('is the file of the Library when the sheet has the drawing of today', async () => {
    const { pose, hash } = libraryPose('vrksasana') ?? {};
    const entry = { id: 'vrksasana', hash };
    expect(await sourceIn([entry], entry, [], pose)).toEqual(libraryAsana('vrksasana'));
  });

  it('is the older drawing when the sheet has that one, and never the one of today', async () => {
    const entry = { id: olderAsana.id, hash: olderAsana.hash as `sha256:${string}` };
    const { text, base } = await sourceIn([entry], entry, [], poseOf(olderAsana.text));
    expect(poseOf(text)).toEqual(poseOf(olderAsana.text));
    expect(base).toBeUndefined();
  });

  it('is written out when the sheet carries it', async () => {
    const entry = { id: 'mine', name: 'Mine', figure: { joints: { shinL: 20 } } };
    expect((await readWork('pose', await sourceIn([entry], entry))).document).toEqual({ asanakit: 3, kind: 'pose', ...entry });
  });

  it('brings the exact asana along that it is a variation of: from the session, from the sheet or from the Library', async () => {
    const tree = poseText('tree', 'Tree', 30);
    const low = (id: string, hash: string): PoseEntryInput => ({ id: 'low', name: 'Low', extends: { id, hash: hash as `sha256:${string}` }, difficulty: 1 });
    const own = low('tree', await asanaHash(tree));
    expect((await sourceIn([own], own, [tree])).base).toBe(tree);
    expect(poseOf((await sourceIn([own, poseOf(tree)], own)).base ?? '')).toEqual(poseOf(tree));
    const bundled = low('vrksasana', await libraryHash('vrksasana'));
    expect((await sourceIn([bundled], bundled)).base).toBe(bundledText('vrksasana'));
    await expect(sourceIn([own], own)).rejects.toThrow('"Low" cannot be opened: base-missing');
  });
});

it('an asana that the sheet does not list, or whose drawing nobody has, is an error with its name', async () => {
  const entry = pin('vrksasana');
  expect(() => entryAt(sheetWith([], ['tree']), at(0, 0))).toThrow('the sheet "flow" has a step with "tree" and does not list it');
  await expect(asanaSource(sheetWith([entry], ['vrksasana']), entry, { bases: [] })).rejects.toThrow('nobody has the drawing of "vrksasana" that the sheet "flow" means');
});

describe('an asana that lives in one sheet alone', () => {
  const kept = new Set(['mine']);

  it.each([
    ['is not a drawing of the Library', pin('vrksasana'), false],
    ['is not one of the Library that is written out', whole('vrksasana'), false],
    ['is not one of My work', whole('mine'), false],
    ['is a variation that is nowhere else', variation('low', 'vrksasana'), true],
    ['is a whole one that is nowhere else', whole('hers'), true],
  ])('%s', (_what, entry, expected) => {
    expect(isOnlyHere(entry, kept)).toBe(expected);
  });
});

it('a sheet that names no style is hand-drawn', () => {
  expect(sheetStyle(sheetWith([], []))).toBe('stick');
  expect(sheetStyle({ ...sheetWith([], []), print: { style: 'blueprint' } })).toBe('blueprint');
});
