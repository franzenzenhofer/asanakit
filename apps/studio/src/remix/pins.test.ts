import { describe, expect, it } from 'vitest';
import { recordOf } from '../../tests/records.js';
import { bundledText, libraryHash, poseText, variationText } from '../../tests/store-documents.js';
import { newerIn } from '../engine/newer.js';
import type { StoredObject } from '../store/record.js';
import { backTo, declineOf, isDeclined, saying, sheetsWith, swapsOf, takingOf, updatesOf } from './pins.js';

const newer = { id: 'low', hash: `sha256:${'1'.repeat(64)}` } as const;

it('a drawing that was declined is known, and a later one or another asana is not', async () => {
  const was = await recordOf({ text: poseText('low', 'Low'), origin: 'made-here' });
  expect(isDeclined(was, newer)).toBe(false);
  const change = declineOf(was, newer);
  expect(change).toMatchObject({ do: 'decline', was });
  const now = { ...was, declined: change.declined };
  expect(isDeclined(now, newer)).toBe(true);
  expect(isDeclined(now, { ...newer, hash: `sha256:${'2'.repeat(64)}` })).toBe(false);
  expect(isDeclined(now, { ...newer, id: 'other' })).toBe(false);
  expect(declineOf(now, { ...newer, id: 'other' }).declined).toHaveLength(2);
});

it('a yes is one change that keeps whose it is', async () => {
  const old = await recordOf({ text: poseText('tree', 'Tree', 10), origin: 'made-here' });
  const tree = await recordOf({ text: poseText('tree', 'Tree', 60), origin: 'made-here', earlierHashes: [old.hash] });
  const was = await recordOf({ text: variationText('low', 'Low', { base: 'tree', hash: old.hash }), base: old.text, origin: 'made-here' });
  const [found] = await newerIn(was, () => Promise.resolve(tree));
  if (found === undefined) throw new Error('nothing newer');
  expect(await takingOf(was, found)).toEqual({ do: 'replace', was, origin: 'made-here', text: was.text.replace(old.hash, tree.hash), base: tree.text });
});

const sheetText = (id: string, steps: readonly string[], poses: readonly string[]): string =>
  `asanakit: 4\nkind: sheet\nid: ${id}\nname: ${id}\nsections:\n  - name: One\n    steps: [${steps.join(', ')}]\nposes: [${poses.join(', ')}]\n`;

const sheet = (id: string, steps: readonly string[], poses: readonly string[], more: Partial<StoredObject> = {}): Promise<StoredObject> =>
  recordOf({ origin: 'made-here', text: sheetText(id, steps, poses), ...more });

const TREE = '{ id: tree, name: Tree, figure: { joints: { shinL: 10 } } }';

const changedTree = async (): Promise<{ readonly old: StoredObject; readonly tree: StoredObject }> => {
  const old = await recordOf({ text: poseText('tree', 'Tree', 10), origin: 'made-here' });
  return { old, tree: await recordOf({ text: poseText('tree', 'Tree', 60), origin: 'made-here', earlierHashes: [old.hash] }) };
};

describe('an asana of My work that was changed', () => {
  it('goes into every sheet of the teacher that shows it as it was, and one change takes each back', async () => {
    const { old, tree } = await changedTree();
    const one = await sheet('one', ['{ pose: tree, note: Look up }'], [TREE]);
    const two = await sheet('two', ['{ pose: tree, side: none }', '{ pose: tree }'], [TREE]);
    const updates = await updatesOf([one, old, two], tree);
    expect(updates.map(({ do: how, was }) => [how, was])).toEqual([['replace', one], ['replace', two]]);
    for (const { text } of updates) expect(text).toContain('shinL: 60');
    expect(updates[0]?.text).toContain('note: Look up');
    const stored = await recordOf({ origin: 'made-here', text: updates[0]?.text ?? '' });
    expect(backTo(one, stored)).toEqual({ do: 'take-back', was: stored, before: one });
  });

  it('leaves a sheet alone that has it already, does not show it, was received, or shows one that was changed for it alone', async () => {
    const { old, tree } = await changedTree();
    const low = `{ id: low, name: Low, extends: { id: tree, hash: '${old.hash}' }, difficulty: 1 }`;
    const others = await Promise.all([
      sheet('new', ['{ pose: tree }'], [TREE.replace('10', '60')]),
      sheet('unused', [], [TREE]),
      sheet('hers', ['{ pose: tree }'], [TREE], { origin: 'received' }),
      sheet('only-here', ['{ pose: low }'], [low], { bases: [old.text] }),
    ]);
    expect(sheetsWith(others, 'tree').map(({ id }) => id)).toEqual(['new']);
    expect(await updatesOf(others, tree)).toEqual([]);
  });

  it('goes into a sheet that shows a variation of it too, and that one stays as it is until somebody says yes to it', async () => {
    const { old, tree } = await changedTree();
    const low = `{ id: low, name: Low, extends: { id: tree, hash: '${old.hash}' }, difficulty: 1 }`;
    const both = await sheet('both', ['{ pose: tree }', '{ pose: low }'], [TREE, low], { bases: [old.text] });
    const [update] = await updatesOf([both], tree);
    expect(update?.text).toContain('shinL: 60');
    expect(update?.text).toContain(old.hash);
    const stored = await recordOf({ origin: 'made-here', text: update?.text ?? '', bases: update?.bases ?? [] });
    expect(backTo(both, stored)).toEqual({ do: 'take-back', was: stored, before: both });
  });
});

describe('a copy of an asana that nobody can change', () => {
  const pin = async (id: string): Promise<string> => `{ id: ${id}, hash: '${await libraryHash(id)}' }`;

  it('goes into the place of the original at every step, and brings along what it was made from', async () => {
    const low = await recordOf({ text: variationText('low', 'Low', { base: 'vrksasana', hash: await libraryHash('vrksasana') }), base: bundledText('vrksasana'), origin: 'made-here' });
    const pins = [await pin('vrksasana'), await pin('tadasana')];
    const day = await sheet('day', ['{ pose: vrksasana, side: left }', '{ pose: tadasana }', '{ pose: vrksasana, side: right }'], pins);
    const none = await sheet('none', ['{ pose: tadasana }'], [pins[1] ?? '']);
    const [swap, ...more] = await swapsOf([day, none], 'vrksasana', low);
    expect(more).toEqual([]);
    expect(swap).toMatchObject({ do: 'replace', was: day, bases: [bundledText('vrksasana')] });
    expect(swap?.text.match(/pose: \w+, side: \w+/g)).toEqual(['pose: low, side: left', 'pose: low, side: right']);
    expect(swap?.text).not.toMatch(/- id: vrksasana/);
  });

  it('may be whole, and then there is nothing to bring', async () => {
    const mine = await recordOf({ text: poseText('mine', 'Mine'), origin: 'made-here' });
    const day = await sheet('day', ['{ pose: tree }'], [TREE]);
    expect(await swapsOf([day], 'tree', mine)).toMatchObject([{ bases: [] }]);
  });
});

it('what an object says is its text, what that is made from and whose it is, and nothing else of its record', async () => {
  const plain = await recordOf({ text: poseText('low', 'Low'), origin: 'made-here' });
  expect(saying(plain)).toEqual({ text: plain.text, origin: 'made-here' });
  expect(saying({ ...plain, base: 'one', bases: ['two'] })).toEqual({ text: plain.text, origin: 'made-here', base: 'one', bases: ['two'] });
});
