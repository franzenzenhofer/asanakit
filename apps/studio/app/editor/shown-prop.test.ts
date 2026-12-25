import { describe, expect, test } from 'vitest';
import { shownProp } from './shown-prop.js';

describe('what the panel shows of a prop', () => {
  test('is the whole prop, with the measures the file leaves out', () => {
    expect(shownProp({ type: 'mat', yaw: 90 })).toMatchObject({ type: 'mat', yaw: 90, at: [0, 0], length: 1.35, width: 0.38 });
  });

  test('is what was typed when no prop can have that measure, so it can be corrected', () => {
    expect(shownProp({ type: 'mat', width: -5 })).toEqual({ type: 'mat', width: -5 });
  });
});
