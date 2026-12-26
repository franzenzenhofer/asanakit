import { describe, expect, it } from 'vitest';
import { recordOf } from '../../tests/records.js';
import { mine, poseText } from '../../tests/store-documents.js';
import { backupOf, backupState, dayOf, daysBetween } from './backup-age.js';

const NOW = new Date(2026, 11, 26, 9);
const daysAgo = (days: number): Date => new Date(2026, 11, 26 - days, 23);
const some = (count: number, knee = 10, now = NOW.toISOString()) =>
  Promise.all(Array.from({ length: count }, (_, n) => recordOf(mine(poseText(`tree-${n}`, `Tree ${n}`, knee)), now)));

describe('without a backup', () => {
  it('nothing is due for the first nine objects', async () => {
    expect(backupState(await some(9), undefined, NOW)).toEqual({ changed: 9, isDue: false });
  });

  it('the tenth makes it due', async () => {
    expect(backupState(await some(10), undefined, NOW)).toEqual({ changed: 10, isDue: true });
  });

  it('it is due when the oldest object is 30 days old', async () => {
    const [young, old] = [await some(1), await some(2, 10, daysAgo(30).toISOString())];
    expect(backupState([...young, ...old], undefined, NOW).isDue).toBe(true);
    expect(backupState(await some(2, 10, daysAgo(29).toISOString()), undefined, NOW).isDue).toBe(false);
  });

  it('there may be nothing at all', () => {
    expect(backupState([], undefined, NOW)).toEqual({ changed: 0, isDue: false });
  });
});

describe('after a backup', () => {
  it('only what is different from the file counts, and what was deleted does not', async () => {
    const all = await some(12);
    const backup = backupOf(dayOf(daysAgo(3)), all);
    expect(backupState(all, backup, NOW)).toEqual({ days: 3, changed: 0, isDue: false });
    const changed = await some(9, 20);
    expect(backupState([...changed, ...all.slice(9, 11)], backup, NOW)).toEqual({ days: 3, changed: 9, isDue: false });
    expect(backupState([...await some(10, 20)], backup, NOW)).toEqual({ days: 3, changed: 10, isDue: true });
  });

  it('30 days make it due, also when nothing has changed', async () => {
    const all = await some(1);
    expect(backupState(all, backupOf(dayOf(daysAgo(29)), all), NOW)).toEqual({ days: 29, changed: 0, isDue: false });
    expect(backupState(all, backupOf(dayOf(daysAgo(30)), all), NOW)).toEqual({ days: 30, changed: 0, isDue: true });
  });

  it('a day that this clock has not reached yet is today', () => {
    expect(backupState([], backupOf('2027-01-05', []), NOW).days).toBe(0);
  });
});

it('a day is the one of this device', () => {
  expect([dayOf(new Date(2026, 0, 5, 0, 10)), dayOf(new Date(2026, 11, 26, 23, 50))]).toEqual(['2026-01-05', '2026-12-26']);
  expect(daysBetween(new Date(2026, 9, 24, 23), new Date(2026, 9, 26, 0))).toBe(2);
});
