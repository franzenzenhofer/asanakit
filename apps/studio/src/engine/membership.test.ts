import { describe, expect, it } from 'vitest';
import { recordOf } from '../../tests/records.js';
import { daySheet, stance, STANCE } from '../../tests/save-documents.js';
import { libraryHash, mine, mixedSheetText, poseText, variationText } from '../../tests/store-documents.js';
import { hashOf, sheetsShowing, showingOf } from './membership.js';
import { savedInto } from './save-edit.js';
import { ownAsana } from './sheet-edits.js';

const TREE = poseText('tree', 'Tree');
const tree = { text: TREE, hash: await hashOf({ text: TREE }) };
const low = { text: variationText('tree-low', 'Low tree', { base: 'tree', hash: tree.hash }), base: TREE };
const sheet = await recordOf({ ...mine(mixedSheetText({ pin: await libraryHash('tadasana'), base: tree.hash })), bases: [TREE] });

describe('the steps that show an asana', () => {
  it('are found for a pin, a whole one and a variation, by its content with its base', async () => {
    const exact = { version: 'exact', steps: [{ hasNote: false }] };
    expect(await showingOf(sheet, { id: 'tadasana', hash: await libraryHash('tadasana') as typeof tree.hash })).toMatchObject({ ...exact, steps: [{ place: { section: 0, step: 0 }, name: 'Mountain Pose' }] });
    expect(await showingOf(sheet, { id: 'palm', hash: await hashOf({ text: 'asanakit: 4\nkind: pose\nid: palm\nname: Palm\n' }) })).toMatchObject(exact);
    expect(await showingOf(sheet, { id: 'tree-low', hash: await hashOf(low) })).toMatchObject(exact);
  });

  it('show another version when a name or an angle differs, and none when no step names it', async () => {
    const renamed = { ...low, text: low.text.replace('Low tree', 'Lower tree') };
    expect(await showingOf(sheet, { id: 'tree-low', hash: await hashOf(renamed) })).toMatchObject({ version: 'other', steps: [{ name: 'Low tree' }] });
    expect(await showingOf(sheet, tree as never)).toBeUndefined();
  });
});

it('a variation in the sheet stays what it is when the asana that it was made from gets another version there', async () => {
  const text = mixedSheetText({ pin: await libraryHash('tadasana'), base: tree.hash }).replace('      - pose: palm\n', '      - pose: tree\n').replace('{ id: palm, name: Palm }', '{ id: tree, name: Tree, figure: { joints: { shinL: 10 } } }');
  const was = await recordOf(mine(text));
  const next = poseText('tree', 'Tree', 60);
  const saved = await savedInto(was, ownAsana({ text: next, hash: await hashOf({ text: next }) }), { replaces: [{ section: 0, step: 1 }], removes: [], adds: false });
  const now = await recordOf({ ...mine(saved.text), bases: saved.bases ?? [] });
  const exact = { id: 'tree-low', hash: await hashOf(low) };
  expect([(await showingOf(was, exact))?.version, (await showingOf(now, exact))?.version]).toEqual(['exact', 'exact']);
  expect((await showingOf(now, { id: 'tree', hash: await hashOf({ text: next }) }))?.version).toBe('exact');
});

it('one variation in three sheets, twice in one, is found at every step, also after that sheet was put in another order, and no more under a new name', async () => {
  const sheets = await Promise.all([['tuesday', [STANCE]], ['sunday', ['pose: savasana']], ['workshop', [STANCE, 'pose: savasana', `${STANCE}, note: Slowly`]], ['friday', [STANCE]]]
    .map(async ([id, steps]) => recordOf(mine(await daySheet(id as string, steps as readonly string[])))));
  const asana = { id: 'stance-k7q2m', hash: await hashOf({ text: stance(10) }) };
  expect((await sheetsShowing(sheets, asana)).map(({ id }) => id)).toEqual(['tuesday', 'workshop', 'friday']);
  const moved = { text: await daySheet('workshop', ['pose: savasana', `${STANCE}, note: Slowly`, STANCE]) };
  expect((await showingOf(moved, asana))?.steps.map(({ place, hasNote }) => [place.step, hasNote])).toEqual([[1, true], [2, false]]);
  const renamed = { ...asana, hash: await hashOf({ text: stance(10).replace('Short stance', 'Shorter stance') }) };
  expect(await sheetsShowing(sheets, renamed)).toEqual([]);
  expect((await showingOf(moved, renamed))?.version).toBe('other');
});

it('a step says its numbers as they are printed: one on both sides has two, and the next section counts on', async () => {
  const text = (await daySheet('tuesday', ['pose: vrksasana, side: both', STANCE, 'pose: vrksasana, side: both'])).replace(
    `      - { ${STANCE} }\n`, `      - { ${STANCE} }\n  - name: Two\n    steps:\n`);
  const numbersOf = async (id: string): Promise<unknown> => (await showingOf({ text }, { id, hash: tree.hash }))?.steps.map(({ numbers, place }) => [place.section, numbers]);
  expect(await numbersOf('vrksasana')).toEqual([[0, [1, 2]], [1, [4, 5]]]);
  expect(await numbersOf('stance-k7q2m')).toEqual([[0, [3]]]);
});

describe('what nobody can answer', () => {
  it('is an error with the name of what is wrong: no sheet, and a variation without its base', async () => {
    await expect(showingOf({ text: TREE }, { id: 'tree', hash: tree.hash })).rejects.toThrow('"tree" is no sheet');
    await expect(hashOf({ text: low.text })).rejects.toThrow('nobody knows what "tree-low" shows: base-missing');
  });

  it('is the name of a drawing that this Library does not have: its id stands there', async () => {
    const text = `asanakit: 4\nkind: sheet\nid: old\nname: Old\nsections: [{ name: One, steps: [{ pose: lost-asana }] }]\nposes: [{ id: lost-asana, hash: '${tree.hash}' }]\n`;
    expect(await showingOf({ text }, { id: 'lost-asana', hash: tree.hash })).toMatchObject({ version: 'exact', steps: [{ name: 'lost-asana' }] });
  });
});
