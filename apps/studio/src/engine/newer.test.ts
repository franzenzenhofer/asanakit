import { describe, expect, it } from 'vitest';
import { asanaHash, bundledText, libraryHash, poseText, variationText } from '../../tests/store-documents.js';
import { recordOf } from '../../tests/records.js';
import type { StoredObject } from '../store/record.js';
import { listed, olderAsana } from '../../tests/older-asana.js';
import { newerIn, type FindOwn } from './newer.js';
import { picturedNewer, withNewer } from './take-newer.js';
import { createVersions } from './versions.js';

const nobody: FindOwn = () => Promise.resolve(undefined);
const only = (...own: readonly StoredObject[]): FindOwn => (id) => Promise.resolve(own.find((object) => object.id === id));

const head = (name: string, steps: readonly string[]): string =>
  `asanakit: 4\nkind: sheet\nid: day\nname: ${name}\nsections:\n  - name: One\n    steps: [${steps.map((pose) => `{ pose: ${pose} }`).join(', ')}]\n`;

const site = createVersions(() => Promise.resolve(new Response(olderAsana.text)));
const offline = createVersions(() => Promise.reject(new TypeError('offline')));

/** An own asana that was changed once. */
const changedTree = async (): Promise<{ readonly old: string; readonly tree: StoredObject }> => {
  const old = await recordOf({ text: poseText('tree', 'Tree', 10), origin: 'made-here' });
  const tree = await recordOf({ text: poseText('tree', 'Tree', 60), origin: 'made-here', earlierHashes: [old.hash] });
  return { old: old.text, tree };
};

describe('a sheet with an older drawing of the Library', () => {
  const pinned = `${head('Day', ['halasana', 'tadasana'])}poses: [{ id: halasana, hash: '${olderAsana.hash}' }, { id: tadasana, hash: '${listed('tadasana')}' }]\n`;

  it('has one newer drawing, and takes the hash of it alone', async () => {
    const [newer, ...more] = await newerIn({ text: pinned }, nobody);
    expect(more).toEqual([]);
    expect(newer).toMatchObject({ id: 'halasana', as: 'pose', name: 'Plough Pose', hash: await libraryHash('halasana') });
    if (newer === undefined) throw new Error('nothing newer');
    const { text } = await withNewer({ text: pinned }, newer);
    expect(text).toContain(await libraryHash('halasana'));
    expect(text).not.toContain(olderAsana.hash);
    expect(text).toContain(listed('tadasana'));
    expect(await newerIn({ text }, nobody)).toEqual([]);
  });

  it('shows the old one beside the new one, with what is different', async () => {
    const [newer] = await newerIn({ text: pinned }, nobody);
    if (newer === undefined) throw new Error('nothing newer');
    const shown = await picturedNewer({ text: pinned }, newer, site);
    expect(shown.before?.object.hash).toBe(olderAsana.hash);
    expect(shown.after.object.hash).toBe(await libraryHash('halasana'));
    expect(shown.differences.length).toBeGreaterThan(0);
  });

  it('shows nothing in its place when the old one cannot be had', async () => {
    const [newer] = await newerIn({ text: pinned }, nobody);
    if (newer === undefined) throw new Error('nothing newer');
    expect(await picturedNewer({ text: pinned }, newer, offline)).toMatchObject({ before: undefined, differences: [] });
  });

  it('shows no other drawing in its place when only others came', async () => {
    const [newer] = await newerIn({ text: pinned }, nobody);
    if (newer === undefined) throw new Error('nothing newer');
    const shown = await picturedNewer({ text: pinned }, { ...newer, old: `sha256:${'0'.repeat(64)}` }, site);
    expect(shown).toMatchObject({ before: undefined, differences: [] });
  });

  it('is not told of a drawing that no step uses, or that this Studio does not know to be older', async () => {
    const unknown = `sha256:${'0'.repeat(64)}`;
    expect(await newerIn({ text: `${head('Day', [])}poses: [{ id: halasana, hash: '${olderAsana.hash}' }]\n` }, nobody)).toEqual([]);
    expect(await newerIn({ text: `${head('Day', ['halasana'])}poses: [{ id: halasana, hash: '${unknown}' }]\n` }, nobody)).toEqual([]);
  });
});

describe('an own asana that a sheet carries', () => {
  const entry = { id: 'tree', name: 'Tree', figure: { joints: { shinL: 10 } } };
  const sheet = `${head('Day', ['tree'])}poses: [${JSON.stringify(entry)}]\n`;

  it('is newer when it was changed since', async () => {
    const { tree } = await changedTree();
    const [newer] = await newerIn({ text: sheet }, only(tree));
    expect(newer).toMatchObject({ id: 'tree', as: 'pose', hash: tree.hash });
    if (newer === undefined) throw new Error('nothing newer');
    expect((await picturedNewer({ text: sheet }, newer, offline)).differences).toEqual(['Bent or turned another way: left knee by 50 degrees']);
    const taken = await withNewer({ text: sheet }, newer);
    expect(taken.text).toContain('shinL: 60');
  });

  it('is shown in the style of the sheet', async () => {
    const { tree } = await changedTree();
    const styleOf = async (text: string): Promise<unknown> => {
      const [newer] = await newerIn({ text }, only(tree));
      if (newer === undefined) throw new Error('nothing newer');
      const { style } = await picturedNewer({ text }, newer, offline);
      return style;
    };
    expect(await styleOf(sheet)).toBe('stick');
    expect(await styleOf(`${sheet}print: { style: solid }\n`)).toBe('solid');
  });

  it('is not when it was deleted, or changed in this sheet only', async () => {
    const { tree } = await changedTree();
    expect(await newerIn({ text: sheet }, nobody)).toEqual([]);
    expect(await newerIn({ text: sheet.replace('10', '11') }, only(tree))).toEqual([]);
  });

  it('may be a variation, and brings what that is made from along', async () => {
    const tree = poseText('tree', 'Tree');
    const extendsTree = { id: 'tree', hash: await asanaHash(tree) };
    const old = await recordOf({ text: variationText('low', 'Low', { base: 'tree', hash: extendsTree.hash }), base: tree, origin: 'made-here' });
    const low = await recordOf({ text: old.text.replace('difficulty: 1', 'difficulty: 2'), base: tree, origin: 'made-here', earlierHashes: [old.hash] });
    const day = { text: `${head('Day', ['low'])}poses: [${JSON.stringify({ id: 'low', name: 'Low', extends: extendsTree, difficulty: 1 })}]\n`, bases: [tree] };
    const [newer] = await newerIn(day, only(low));
    expect(newer).toMatchObject({ id: 'low', as: 'pose', hash: low.hash, old: { base: tree }, next: { base: tree } });
    if (newer === undefined) throw new Error('nothing newer');
    const taken = await withNewer(day, newer);
    expect(taken.text).toContain('difficulty: 2');
    expect(new Set(taken.bases)).toEqual(new Set([tree]));
  });

  it('cannot be looked for in a sheet that nobody could read whole', async () => {
    const day = { text: `${head('Day', ['low'])}poses: [{ id: low, name: Low, extends: { id: tree, hash: '${olderAsana.hash}' } }]\n` };
    await expect(newerIn(day, nobody)).rejects.toThrow('the sheet "day" is not whole: base-missing');
  });

  it('leaves its old version to the variations of it in the same sheet', async () => {
    const { old, tree } = await changedTree();
    const low = `{ id: low, name: Low, extends: { id: tree, hash: '${await asanaHash(old)}' }, difficulty: 1 }`;
    const both = `${head('Day', ['tree', 'low'])}poses: [${JSON.stringify(entry)}, ${low}]\n`;
    const [newer, ...more] = await newerIn({ text: both }, only(tree));
    expect(more).toEqual([]);
    if (newer === undefined) throw new Error('nothing newer');
    const taken = await withNewer({ text: both }, newer);
    const [next] = await newerIn(taken, only(tree));
    expect(next).toMatchObject({ id: 'low', as: 'base', name: 'Low', from: 'Tree' });
    if (next === undefined) throw new Error('nothing newer');
    expect((await withNewer(taken, next)).text).toContain(tree.hash);
  });
});

describe('a variation', () => {
  it('of an own asana that was changed says the same difference from the new one', async () => {
    const { old, tree } = await changedTree();
    const low = { text: variationText('low', 'Low tree', { base: 'tree', hash: await asanaHash(old) }), base: old };
    const [newer] = await newerIn(low, only(tree));
    expect(newer).toMatchObject({ id: 'low', as: 'base', name: 'Low tree', from: 'Tree', hash: tree.hash });
    if (newer === undefined) throw new Error('nothing newer');
    const shown = await picturedNewer(low, newer, offline);
    expect(shown.before?.pose?.difficulty).toBe(1);
    expect(shown.after.pose?.difficulty).toBe(1);
    expect(shown).toMatchObject({ differences: ['Bent or turned another way: left knee by 50 degrees'], problems: [] });
    const taken = await withNewer(low, newer);
    expect(taken).toMatchObject({ base: tree.text });
    expect(taken.text).toBe(low.text.replace(await asanaHash(old), tree.hash));
  });

  it('says it when the body cannot do the result', async () => {
    const old = await recordOf({ text: poseText('tree', 'Tree', 10), origin: 'made-here' });
    const tree = await recordOf({ text: poseText('tree', 'Tree', 175), origin: 'made-here', earlierHashes: [old.hash] });
    const low = { text: variationText('low', 'Low tree', { base: 'tree', hash: old.hash }), base: old.text };
    const [newer] = await newerIn(low, only(tree));
    if (newer === undefined) throw new Error('nothing newer');
    expect((await picturedNewer(low, newer, offline)).problems).toEqual(['The left knee bends further than a knee can.']);
  });

  it('says it of the head too', async () => {
    const old = await recordOf({ text: poseText('tree', 'Tree', 10), origin: 'made-here' });
    const text = old.text.replace('shinL: 10', 'head: { flex: 100 }');
    const low = { text: variationText('low', 'Low tree', { base: 'tree', hash: old.hash }), base: old.text };
    const [newer] = await newerIn(low, only(await recordOf({ text, origin: 'made-here', earlierHashes: [old.hash] })));
    if (newer === undefined) throw new Error('nothing newer');
    expect((await picturedNewer(low, newer, offline)).problems).toEqual(['The head bends further than a head can.']);
  });

  it('has nothing newer when its original is as it was, deleted, or a variation by now', async () => {
    const { old, tree } = await changedTree();
    const low = { text: variationText('low', 'Low tree', { base: 'tree', hash: tree.hash }), base: tree.text };
    expect(await newerIn(low, only(tree))).toEqual([]);
    const before = { text: variationText('low', 'Low tree', { base: 'tree', hash: await asanaHash(old) }), base: old };
    expect(await newerIn(before, nobody)).toEqual([]);
    const text = variationText('tree', 'Tree', { base: 'tadasana', hash: await libraryHash('tadasana') });
    const moved = await recordOf({ text, base: bundledText('tadasana'), origin: 'made-here', earlierHashes: [await asanaHash(old) as `sha256:${string}`] });
    expect(await newerIn(before, only(moved))).toEqual([]);
  });

  it('is told of a sheet without a list of asanas that there is none', async () => {
    expect(await newerIn({ text: head('Day', []) }, nobody)).toEqual([]);
  });

  it('is no matter for an asana that is written whole', async () => {
    expect(await newerIn({ text: poseText('tree', 'Tree') }, nobody)).toEqual([]);
  });
});
