import { contentHash, expandSheet, parseAuthoredSheet, parsePose, removeStep, renameSection, type SheetSpec, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { libraryHash, mixedSheetText, poseText } from '../../tests/store-documents.js';
import { librarySheet } from './library.js';
import { createFinder, type AsanaFinder } from './found-asanas.js';
import { layPages } from './paper-pages.js';
import { draftOf } from './sheet-draft.js';
import { stepCount } from './step-count.js';
import { openSite } from '../../tests/site.js';
import { createVersions } from './versions.js';

/** On a site that has no older drawing. */
const finderHere = async (): Promise<AsanaFinder> => createFinder(createVersions((await openSite([])).load));

const TREE = poseText('tree', 'Tree', 10);
const NOBODY_HAS = `sha256:${'0'.repeat(64)}`;
const mixed = parseAuthoredSheet(mixedSheetText({ pin: await libraryHash('tadasana'), base: await contentHash(parsePose(TREE)) }));

const hatha = (): SheetSpecInput => parseAuthoredSheet(librarySheet('hatha-beginner')?.text ?? '');

describe('a sheet that is being built', () => {
  it('has the steps and the numbers of its paper, and the paper itself', async () => {
    const sheet = hatha();
    const finder = await finderHere();
    await finder.learn(sheet, []);
    const { sections, paper } = draftOf(sheet, finder);
    if (paper === undefined) throw new Error('no paper');
    const numbers = sections.flatMap(({ steps }) => steps).flatMap(({ words }) => words.numbers);
    expect(numbers).toEqual(expandSheet(paper).map((_, index) => index + 1));
    expect(stepCount(sheet)).toBe(18);
  });

  it('keeps its empty sections, because somebody is about to fill them', async () => {
    const sheet: SheetSpecInput = { ...mixed, sections: [{ name: 'Later', steps: [] }, ...mixed.sections ?? [], { name: '', steps: [], repeat: 3 }] };
    const finder = await finderHere();
    await finder.learn(sheet, [TREE]);
    const { sections } = draftOf(sheet, finder);
    expect(sections.map(({ name, repeat, steps }) => [name, repeat, steps.length])).toEqual([['Later', 1, 0], ['Practice', 1, 3], ['', 3, 0]]);
    expect(sections[1]?.steps.map(({ words }) => words.name)).toEqual(['Mountain Pose', 'Palm', 'Low tree']);
  });

  it('keeps a step whose asana is missing, with the reason, and has no paper then', async () => {
    const poses = (mixed.poses ?? []).map((entry) => (entry.id === 'tadasana' ? { id: 'tadasana', hash: NOBODY_HAS as `sha256:${string}` } : entry));
    const sheet = { ...mixed, poses };
    const finder = await finderHere();
    await finder.learn(sheet, [TREE]);
    const { sections, missing, paper } = draftOf(sheet, finder);
    expect(sections[0]?.steps[0]).toMatchObject({ words: { name: 'Mountain Pose' }, figure: { missing: 'other-version' } });
    expect(missing).toBe(1);
    expect(paper).toBeUndefined();
  });

  it('has a paper without any step, and nothing on it but its name', async () => {
    const draft = draftOf({ asanakit: 3, kind: 'sheet', id: 'new', name: 'New' }, await finderHere());
    expect(draft).toMatchObject({ sections: [], missing: 0, paper: { name: 'New' } });
    expect(layPages(draft.paper as SheetSpec).pages).toHaveLength(1);
  });

  it('reads only the sections again that an edit has changed or moved', async () => {
    const sheet = hatha();
    const finder = await finderHere();
    await finder.learn(sheet, []);
    const first = draftOf(sheet, finder);
    const named = { ...sheet, name: 'Another' };
    const second = draftOf(named, finder, { document: sheet, draft: first });
    expect(second.sections.map((section, index) => section === first.sections[index])).toEqual([true, true, true, true, true]);
    expect(second.paper?.name).toBe('Another');
    const shorter = removeStep(named, { section: 2, step: 0 });
    const third = draftOf(shorter, finder, { document: named, draft: second });
    expect(third.sections.map((section, index) => section === first.sections[index])).toEqual([true, true, false, false, false]);
    expect(third).toEqual(draftOf(shorter, finder));
    const ruled: SheetSpecInput = { ...sheet, print: { style: 'blueprint' } };
    expect(draftOf(ruled, finder, { document: sheet, draft: first })).toEqual(draftOf(ruled, finder));
  });

  it('takes an empty section again too', async () => {
    const sheet: SheetSpecInput = { asanakit: 3, kind: 'sheet', id: 'new', name: 'New', sections: [{ name: 'Later', steps: [] }] };
    const finder = await finderHere();
    const first = draftOf(sheet, finder);
    expect(draftOf({ ...sheet, name: 'Newer' }, finder, { document: sheet, draft: first }).sections[0]).toBe(first.sections[0]);
  });

  it('cannot be read before its asanas were looked up', async () => {
    const sheet = hatha();
    const finder = await finderHere();
    expect(() => draftOf(sheet, finder)).toThrow('nobody has looked up "sukhasana"');
  });
});

describe('looking up the asanas', () => {
  it('is done once for each: the next edit finds the same ones at once', async () => {
    const sheet = hatha();
    const finder = await finderHere();
    await finder.learn(sheet, []);
    const before = finder.known(sheet);
    const renamed = renameSection(sheet, 0, 'Slowly');
    await finder.learn(renamed, []);
    expect(before.size).toBe(18);
    for (const [id, found] of finder.known(renamed)) expect(found).toBe(before.get(id));
  });

  it('looks again for one that was missing, which takes none of the others along', async () => {
    const finder = await finderHere();
    await finder.learn(mixed, []);
    const before = finder.known(mixed);
    expect(before.get('tree-low')).toEqual({ missing: 'not-here' });
    expect(before.get('tadasana')).toMatchObject({ pose: { name: 'Mountain Pose' } });
    await finder.learn(mixed, [TREE]);
    expect(finder.known(mixed).get('tree-low')).toMatchObject({ pose: { name: 'Low tree' } });
    expect(finder.known(mixed).get('tadasana')).toBe(before.get('tadasana'));
  });
});
