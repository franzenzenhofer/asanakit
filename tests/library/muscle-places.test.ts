/** Every muscle lies where an anatomical model has it, or there is a reason why not. */
import { describe, expect, test } from 'vitest';
import { compareAll, type Comparison } from '../../scripts/anatomy/compare.js';
import { faultsOf, OUTSIDE, placeName } from '../../scripts/anatomy/limits.js';
import { readModel } from '../../scripts/anatomy/model.js';

const model = readModel();
const comparisons = compareAll(model);

test.each(comparisons.map((each) => [placeName(each), each] as const))('%s is within the limits, or on the list of those that are not', (name, comparison) => {
  const faults = faultsOf(comparison);
  if (OUTSIDE[name] === undefined) expect(faults).toEqual([]);
  else expect(faults, 'inside again: take it off the list').not.toEqual([]);
});

test('the list names only places that there are', () => {
  const names = comparisons.map(placeName);
  expect(Object.keys(OUTSIDE).filter((name) => !names.includes(name))).toEqual([]);
});

describe('a muscle that is where the model has it', () => {
  /** In its place, with everything on it. */
  const right: Comparison = {
    ...(comparisons[0] as Comparison), part: 'thighL', ours: { begins: 0.1, ends: 0.9, middle: 0, width: 0.3, degrees: 90 }, model: { begins: 0.1, ends: 0.9, middle: 0, width: 0.3, degrees: 90 },
    error: { begins: 0, ends: 0, width: 0, middle: 0 }, overlap: { onIt: 1, covers: 1 },
    levels: [{ at: 0.15, ours: [-30, 60], model: [-30, 60] }, { at: 0.85, ours: [-48, 90], model: [-48, 90] }],
  };

  test('has no fault', () => {
    expect(faultsOf(right)).toEqual([]);
  });

  test.each<[string, Partial<Comparison>]>([
    ['begins 0.12', { ours: { ...right.ours, begins: 0.22 } }],
    ['ends -0.12', { ours: { ...right.ours, ends: 0.78 } }],
    ['width -18 degrees', { ours: { ...right.ours, degrees: 72 } }],
    ['middle 12 degrees', { error: { ...right.error, middle: 12 } }],
    ['on it 70%', { overlap: { onIt: 0.7, covers: 1 } }],
    ['edges at 0.85 off by 30 and 0 degrees', { levels: [{ at: 0.85, ours: [-18, 90], model: [-48, 90] }] }],
    ['edges at 0.85 off by 0 and -18 degrees', { levels: [{ at: 0.85, ours: [150, 222], model: [150, 240] }] }],
    ['nothing at 0.85', { levels: [{ at: 0.85, ours: null, model: [-48, 90] }] }],
    ['covers 60%', { overlap: { onIt: 1, covers: 0.6 } }],
  ])('has one when it leaves it: %s', (fault, change) => {
    expect(faultsOf({ ...right, ...change })).toEqual([fault]);
  });

  test('is compared only where a muscle of ours can be as wide', () => {
    expect(faultsOf({ ...right, levels: [{ at: 0, ours: [-18, 216], model: [-78, 234] }] })).toEqual([]);
  });

  test('may end at the knee while that of the model goes on to the shin', () => {
    expect(faultsOf({ ...right, ours: { ...right.ours, ends: 1 }, model: { ...right.model, ends: 1.1 } })).toEqual([]);
  });
});

describe('what is handed on of the model', () => {
  test('has the credit that its licence asks for', () => {
    expect(model.credit).toBe('BodyParts3D, (c) The Database Center for Life Science licensed under CC Attribution 4.0 International');
  });

  test('has no map of a muscle whose shape comes from Z-Anatomy', () => {
    const without = comparisons.filter(({ overlap }) => overlap === undefined).map(({ id }) => id);
    expect(without.sort()).toEqual(['latissimus', 'obliques', 'rectusAbdominis']);
  });
});
