import { describe, expect, it } from 'vitest';
import { currentMark } from './navigation.js';

describe('the mark on a place of the navigation', () => {
  it('says "page" on the place itself', () => {
    expect(currentMark({ page: 'asanas' }, 'asanas', 'asanas')).toBe('page');
    expect(currentMark({ page: 'home' }, 'home', 'home')).toBe('page');
  });

  it('says "true" while something opened from the place is shown, because its link leads elsewhere', () => {
    expect(currentMark({ page: 'asana', id: 'vrksasana' }, 'asanas', 'asanas')).toBe('true');
    expect(currentMark({ page: 'asana', id: 'tree-k7q2m' }, 'home', 'home')).toBe('true');
  });

  it('is on one place at most', () => {
    expect(currentMark({ page: 'asanas' }, 'home', 'asanas')).toBeUndefined();
    expect(currentMark({ page: 'unknown', address: '#/x' }, 'asanas', undefined)).toBeUndefined();
  });
});
