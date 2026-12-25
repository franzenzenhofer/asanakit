import { describe, expect, it } from 'vitest';
import { currentMark } from './navigation.js';

describe('the mark on a place of the navigation', () => {
  it('says "page" on the place itself', () => {
    expect(currentMark({ page: 'library' }, 'library')).toBe('page');
    expect(currentMark({ page: 'my-work' }, 'my-work')).toBe('page');
  });

  it('says "true" while something opened from the place is shown, because its link leads elsewhere', () => {
    expect(currentMark({ page: 'asana', id: 'vrksasana' }, 'library')).toBe('true');
    expect(currentMark({ page: 'settings' }, 'my-work')).toBe('true');
  });

  it('is on one place at most', () => {
    expect(currentMark({ page: 'library' }, 'my-work')).toBeUndefined();
    expect(currentMark({ page: 'unknown', address: '#/x' }, 'library')).toBeUndefined();
  });
});
