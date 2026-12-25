import { describe, expect, it } from 'vitest';
import { counterpart, readJoint, writeJoint } from './joints.js';

describe('joint channels', () => {
  it('reads bare numbers as flexion and antonym names as negations', () => {
    expect(readJoint(90)).toEqual({ flex: 90, abduct: 0, twist: 0 });
    expect(readJoint({ extend: 30, adduct: 10, internalRotation: 5 })).toEqual({ flex: -30, abduct: -10, twist: -5 });
  });

  it('reads a joint nobody wrote as a joint at rest', () => {
    expect(readJoint(undefined)).toEqual({ flex: 0, abduct: 0, twist: 0 });
  });

  it('writes the most compact legal form', () => {
    expect(writeJoint({ flex: 90, abduct: 0, twist: 0 })).toBe(90);
    expect(writeJoint({ flex: 0, abduct: 0, twist: 0 })).toBeUndefined();
    expect(writeJoint({ flex: 0, abduct: 45, twist: -10 })).toEqual({ abduct: 45, twist: -10 });
  });

  it('finds the opposite limb', () => {
    expect(counterpart('thighL')).toBe('thighR');
    expect(counterpart('spine')).toBeNull();
  });
});
