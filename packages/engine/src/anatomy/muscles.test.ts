import { describe, expect, test } from 'vitest';
import { DEFAULT_RIG } from '../core/rig.js';
import { MUSCLE_IDS, type MuscleId } from '../format/vocabulary.js';
import { MUSCLES } from './muscles.js';

describe('muscle definitions', () => {
  test('every muscle sits on a bone the rig actually has', () => {
    // Derived from the rig itself, so a new bone cannot be forgotten here.
    const bases = new Set(DEFAULT_RIG.bones.map((b) => b.id.replace(/[LR]$/, '')));
    for (const id of MUSCLE_IDS) expect([...bases]).toContain(MUSCLES[id].bone);
  });

  test('every muscle spans a positive length of its bone', () => {
    for (const id of MUSCLE_IDS) expect(MUSCLES[id].t1).toBeGreaterThan(MUSCLES[id].t0);
  });
});

/** The sources are named in muscles.ts. A muscle that is mainly on one side of its bone is listed for that side. */
describe('the side of its bone a muscle lies on', () => {
  const placed = (where: (id: MuscleId) => boolean): MuscleId[] => MUSCLE_IDS.filter(where).sort();
  const isAcross = (id: MuscleId): boolean => Math.abs(MUSCLES[id].lateral) > Math.abs(MUSCLES[id].sagittal);

  test('front', () => {
    expect(placed((id) => !isAcross(id) && MUSCLES[id].sagittal > 0)).toEqual(
      ['biceps', 'forearmFlexors', 'hipFlexors', 'quadriceps', 'rectusAbdominis', 'tibialisAnterior'],
    );
  });

  test('back', () => {
    expect(placed((id) => !isAcross(id) && MUSCLES[id].sagittal < 0)).toEqual(
      ['erectorSpinae', 'gastrocnemius', 'gluteus', 'hamstrings', 'rotatorCuff', 'triceps'],
    );
  });

  test('to the side, away from the middle of the body or toward it', () => {
    expect(placed((id) => isAcross(id) && MUSCLES[id].lateral > 0)).toEqual(
      ['deltoid', 'latissimus', 'obliques', 'pectoralis', 'serratus', 'trapezius'],
    );
    expect(placed((id) => isAcross(id) && MUSCLES[id].lateral < 0)).toEqual(['adductors']);
  });

  test('of the pairs on the trunk, the chest is in front and the lats and the trapezius are at the back', () => {
    expect(MUSCLES.pectoralis.sagittal).toBeGreaterThan(0);
    expect(MUSCLES.latissimus.sagittal).toBeLessThan(0);
    expect(MUSCLES.trapezius.sagittal).toBeLessThan(0);
  });

  test('the shin muscle is outside, and the hip flexor ends inside, high on the thigh', () => {
    expect(MUSCLES.tibialisAnterior.lateral).toBeGreaterThan(0);
    expect(MUSCLES.hipFlexors.lateral).toBeLessThan(0);
    expect(MUSCLES.hipFlexors.t1).toBeLessThan(0.25);
  });
});
