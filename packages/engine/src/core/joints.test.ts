import { describe, expect, test } from 'vitest';
import { jointQuat, normalizeJoint } from './joints.js';
import { axisAngleDeg, mulQuat, QUAT_IDENTITY } from './quat.js';
import { DEFAULT_RIG } from './rig.js';
import type { BoneDef } from './types.js';

const thigh = DEFAULT_RIG.bones.find(({ id }) => id === 'thighL') as BoneDef;

describe('normalizeJoint', () => {
  test('a number is flexion', () => {
    expect(normalizeJoint(30)).toEqual({ flex: 30, abduct: 0, twist: 0 });
  });

  test('the opposite movements count backwards on the same axis', () => {
    expect(normalizeJoint({ extend: 10, adduct: 20, internalRotation: 30 })).toEqual({ flex: -10, abduct: -20, twist: -30 });
    expect(normalizeJoint({ flex: 15, extend: 10, externalRotation: 5, twist: 1 })).toEqual({ flex: 5, abduct: 0, twist: 6 });
  });
});

describe('jointQuat', () => {
  test('a joint at rest does not turn its bone', () => {
    expect(jointQuat(thigh, 0)).toEqual(QUAT_IDENTITY);
    expect(jointQuat(thigh, {})).toEqual(QUAT_IDENTITY);
  });

  test('twists first, then abducts, then flexes', () => {
    const { flexAxis, abductAxis, twistAxis } = thigh;
    const byHand = mulQuat(axisAngleDeg(flexAxis, 40), mulQuat(axisAngleDeg(abductAxis, 20), axisAngleDeg(twistAxis, 10)));
    jointQuat(thigh, { flex: 40, abduct: 20, twist: 10 }).forEach((value, i) => expect(value).toBeCloseTo(byHand[i] as number, 15));
  });
});
