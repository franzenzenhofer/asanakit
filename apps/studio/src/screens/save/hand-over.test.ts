import { expect, it } from 'vitest';
import { handOver, takeOver } from './hand-over.js';

it('is said once, by the page that it is meant for', () => {
  handOver('tree', 'undone');
  expect(takeOver('tree')).toBe('undone');
  expect(takeOver('tree')).toBeUndefined();
});

it('is not said later when somebody went elsewhere', () => {
  handOver('tree', 'undone');
  expect(takeOver('boat')).toBeUndefined();
  expect(takeOver('tree')).toBeUndefined();
});
