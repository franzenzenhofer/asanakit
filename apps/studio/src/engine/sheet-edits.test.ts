import { contentHash, parseAuthoredSheet, parsePose, serializeSheet, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { bundledText, libraryHash, poseText, variationText } from '../../tests/store-documents.js';
import { libraryPose, type HashedPose } from './library.js';
import { addAsana, bundledAsana, ownAsana, swapAsana } from './sheet-edits.js';

const EMPTY: SheetSpecInput = { asanakit: 3, kind: 'sheet', id: 'new', name: 'New', sections: [{ name: 'Practice', steps: [] }] };
const TREE = poseText('tree', 'Tree');

const bundled = (id: string): HashedPose => {
  const found = libraryPose(id);
  if (found === undefined) throw new Error(id);
  return found;
};

const own = async (text: string, base?: string) => {
  const pose = parsePose(base ?? text);
  return ownAsana({ text, hash: await contentHash(pose), ...(base === undefined ? {} : { base }) });
};

describe('adding an asana to a sheet', () => {
  it('of the library names it by its exact content, once for all steps that show it', async () => {
    const asana = bundledAsana(bundled('tadasana'));
    const once = await addAsana(EMPTY, { section: 0, asana, bases: [] });
    const twice = await addAsana(once, { section: 0, asana, bases: [] });
    expect(twice.poses).toEqual([{ id: 'tadasana', hash: await libraryHash('tadasana') }]);
    expect(twice.sections).toEqual([{ name: 'Practice', steps: [{ pose: 'tadasana' }, { pose: 'tadasana' }] }]);
  });

  it('that has a left and a right puts both sides into the practice', async () => {
    const asana = bundledAsana(bundled('vrksasana'));
    expect((await addAsana(EMPTY, { section: 0, asana, bases: [] })).sections?.[0]?.steps).toEqual([{ pose: 'vrksasana', side: 'both' }]);
  });

  it('that was turned before is seen from there', async () => {
    const asana = bundledAsana(bundled('vrksasana'));
    const { sections } = await addAsana(EMPTY, { section: 0, asana, bases: [], camera: { azimuth: 30, elevation: 10 } });
    expect(sections?.[0]?.steps).toEqual([{ pose: 'vrksasana', side: 'both', camera: { azimuth: 30, elevation: 10 } }]);
  });

  it('of the teacher carries it whole, and a variation as what differs, with its base at hand', async () => {
    const tree = await own(TREE);
    const low = await own(variationText('tree-low', 'Low tree', { base: 'tree', hash: await contentHash(parsePose(TREE)) }), TREE);
    expect(tree).toMatchObject({ isOwn: true, pose: { name: 'Tree' } });
    expect(low).toMatchObject({ isOwn: true, pose: { name: 'Low tree', difficulty: 1 }, base: TREE });
    const sheet = await addAsana(await addAsana(EMPTY, { section: 0, asana: tree, bases: [] }), { section: 0, asana: low, bases: [] });
    const read = parseAuthoredSheet(serializeSheet(sheet));
    expect(read.poses).toMatchObject([{ id: 'tree', name: 'Tree' }, { id: 'tree-low', extends: { id: 'tree' } }]);
    expect(read.poses?.[1]).not.toHaveProperty('figure');
    expect(await addAsana(sheet, { section: 0, asana: low, bases: [TREE] })).toMatchObject({ poses: sheet.poses });
  });

  it('goes to the end of its section, and makes the first one where there is none', async () => {
    const asana = bundledAsana(bundled('savasana'));
    const two: SheetSpecInput = { ...EMPTY, sections: [{ name: 'Standing', steps: [] }, { name: 'Floor', steps: [] }] };
    expect((await addAsana(two, { section: 0, asana, bases: [] })).sections?.map(({ steps }) => steps.length)).toEqual([1, 0]);
    expect((await addAsana({ ...EMPTY, sections: [] }, { section: 0, asana, bases: [] })).sections).toEqual([{ name: 'Practice', steps: [{ pose: 'savasana' }] }]);
  });

  it('makes the first section also where the sheet says nothing about sections', async () => {
    const bare: SheetSpecInput = { asanakit: 3, kind: 'sheet', id: 'new', name: 'New' };
    const next = await addAsana(bare, { section: 0, asana: bundledAsana(bundled('savasana')), bases: [] });
    expect(next.sections).toEqual([{ name: 'Practice', steps: [{ pose: 'savasana' }] }]);
  });

  it('takes no sheet for an asana, and no variation without its base', () => {
    const { hash } = bundled('savasana');
    expect(() => ownAsana({ text: serializeSheet(EMPTY), hash })).toThrow('"new" is no asana');
    expect(() => ownAsana({ text: variationText('low', 'Low tree', { base: 'tree', hash }), hash })).toThrow('the variation "low" needs the text of its base');
  });

  it('leaves another drawing with the same id alone', async () => {
    const old = parsePose(bundledText('tadasana').replace(/^name: .*$/m, 'name: Another Mountain'));
    const sheet = { ...EMPTY, poses: [old] };
    const next = await addAsana(sheet, { section: 0, asana: bundledAsana(bundled('tadasana')), bases: [] });
    expect(next.poses?.[0]).toBe(old);
    expect(next.sections?.[0]?.steps).toEqual([{ pose: 'tadasana-2' }]);
  });
});

describe('another asana for a step', () => {
  const places = [{ section: 0, step: 0 }];

  it('takes over what was said, and the old one leaves the sheet', async () => {
    const sheet = await addAsana(EMPTY, { section: 0, asana: bundledAsana(bundled('vrksasana')), bases: [] });
    const swapped = await swapAsana(sheet, places, { asana: bundledAsana(bundled('virabhadrasana-b')), bases: [] });
    expect(swapped.sections).toEqual([{ name: 'Practice', steps: [{ pose: 'virabhadrasana-b', side: 'both' }] }]);
    expect(swapped.poses).toEqual([{ id: 'virabhadrasana-b', hash: await libraryHash('virabhadrasana-b') }]);
  });

  it('can be a variation of the teacher, with its base at hand', async () => {
    const sheet = await addAsana(EMPTY, { section: 0, asana: bundledAsana(bundled('vrksasana')), bases: [] });
    const low = await own(variationText('tree-low', 'Low tree', { base: 'tree', hash: await contentHash(parsePose(TREE)) }), TREE);
    const swapped = await swapAsana(sheet, places, { asana: low, bases: [] });
    expect(swapped.poses).toEqual([low.entry]);
    // Its base has a place of its own beside the sheet, and the next edit reads it from there.
    const back = await swapAsana(swapped, places, { asana: bundledAsana(bundled('vrksasana')), bases: [TREE] });
    expect(back.poses).toEqual(sheet.poses);
  });
});
