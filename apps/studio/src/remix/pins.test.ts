import { expect, it } from 'vitest';
import { recordOf } from '../../tests/records.js';
import { poseText, variationText } from '../../tests/store-documents.js';
import { newerIn } from '../engine/newer.js';
import { declineOf, isDeclined, takingOf } from './pins.js';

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
