import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { solvePose } from '@franzenzenhofer/asanakit-engine';
import { misfits, storedFacts } from '../../scripts/limb-order.js';

/**
 * In a Lotus, a bind or an arm balance the limbs cross, and a figure in which one has slipped through another is a different asana. No other check sees it.
 * A new asana whose limbs cross gets its facts after somebody has looked at it: `npm run limb-order -- its-id` prints them for `limb-order.json`. When this
 * test fails after a change of a figure, the figure is wrong and not the fact.
 */
const { poses } = bundledLibrary();
const facts = storedFacts();

test('in every asana the limbs pass each other on the side they should', () => {
  expect([...poses.values()].flatMap((pose) => misfits(solvePose(pose), facts[pose.id]).map((text) => `${pose.id}: ${text}`))).toEqual([]);
});

test('the facts are about asanas of the library', () => {
  expect(Object.keys(facts).filter((id) => !poses.has(id))).toEqual([]);
});
