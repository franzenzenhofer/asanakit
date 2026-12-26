import { expect, it } from 'vitest';
import { planSettings } from './settings-import.js';

const RULED = { style: 'blueprint', paper: 'a4', startSide: 'right' } as const;
const SOLID = { ...RULED, style: 'solid' } as const;
const BROKEN = { ...RULED, style: 'ink' };

it.each([
  ['a backup without settings changes none', undefined, SOLID, undefined],
  ['a device where nobody has chosen takes them', RULED, undefined, { way: 'take', settings: RULED }],
  ['a device that has the same needs nothing', RULED, { ...RULED }, undefined],
  ['a device with a choice of its own keeps it', RULED, SOLID, { way: 'keep', settings: RULED }],
  ['settings that nobody can read are replaced', RULED, BROKEN, { way: 'take', settings: RULED }],
  ['what this Studio does not know is left out', BROKEN, undefined, { way: 'refuse', refused: { field: 'style', received: 'ink' } }],
])('%s', (_, inFile, own, plan) => {
  expect(planSettings(inFile, own)).toEqual(plan);
});
