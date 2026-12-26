import { expect, it } from 'vitest';
import { daysLeft, KEPT_DAYS } from './trash-time.js';

const HOUR = 3_600_000;
const DELETED = Date.parse('2026-12-01T10:00:00.000Z');

it.each([
  ['at once', 0, KEPT_DAYS],
  ['with a clock that was set back', -50 * HOUR, KEPT_DAYS],
  ['an hour later', HOUR, 30],
  ['a day and an hour later', 25 * HOUR, 29],
  ['in the last hour', 30 * 24 * HOUR - HOUR, 1],
  ['too late, on a page that stayed open', 31 * 24 * HOUR, 0],
])('%s after %d ms: %d days left', (_when, after, days) => {
  expect(daysLeft(DELETED, DELETED + after)).toBe(days);
});
