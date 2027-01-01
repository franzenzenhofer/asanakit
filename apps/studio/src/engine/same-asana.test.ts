import { expect, it } from 'vitest';
import { bundledText } from '../../tests/store-documents.js';
import { withTrueClaims } from './claims.js';
import { compareWithStart } from './same-asana.js';
import { readWork } from './work.js';

const { document: cow } = await readWork('pose', { text: bundledText('bitilasana') });

it('an asana is the start again by what it says, and a name counts', () => {
  const { isStart } = compareWithStart(cow);
  expect(isStart(structuredClone(cow))).toBe(true);
  expect(isStart({ ...cow, figure: { ...cow.figure, joints: { ...cow.figure?.joints, footL: 0 } } })).toBe(cow.figure?.joints?.footL === undefined);
  expect(isStart({ ...cow, name: 'My cow' })).toBe(false);
  expect(isStart({ ...cow, by: 'Somebody' })).toBe(false);
});

it('the first body is known again, though a change on the way took a claim away', () => {
  const { isStart, hasStartBody } = compareWithStart(cow);
  const flat = withTrueClaims({ ...cow, figure: {} }, cow, cow);
  expect(flat.expect?.length).toBeLessThan(cow.expect?.length ?? 0);
  expect(hasStartBody(flat)).toBe(false);
  const back = { ...flat, figure: structuredClone(cow.figure) };
  expect([isStart(back), hasStartBody(back)]).toEqual([false, true]);
});
