import { describe, expect, test } from 'vitest';
import { channelsOf, isHinge, rangeAt, ROM, termFor } from './rom.js';
import { validatePose } from './validate.js';
import { BONE_IDS } from '../core/types.js';
import { parsePose } from '../format/index.js';
import { propSchema } from '../format/schema.js';

const poseWith = (joints: string): ReturnType<typeof parsePose> =>
  parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nfigure:\n  joints:\n${joints}\n`, 't.pose.yaml');

describe('the range of motion table is the one source of truth', () => {
  test('every bone in the rig has a range of motion', () => {
    for (const bone of BONE_IDS) expect(Object.keys(ROM[bone]).length).toBeGreaterThan(0);
  });

  test('a hinge has exactly one bending channel - a knee does not abduct', () => {
    expect(isHinge('shinL')).toBe(true);
    expect(isHinge('shinR')).toBe(true);
    expect(ROM.shinL.abduct).toBeUndefined();
    // A bent knee also turns the shin about its own length.
    expect(channelsOf('shinL')).toEqual(['flex', 'twist']);
  });

  test('only hinges lack a movement, and only the one to the side', () => {
    const lacking = BONE_IDS.filter((bone) => channelsOf(bone).length < 3);
    expect(lacking).toEqual(BONE_IDS.filter(isHinge));
    for (const bone of lacking) expect(channelsOf(bone)).toEqual(['flex', 'twist']);
  });

  test('rest is inside every range', () => {
    for (const bone of BONE_IDS) {
      for (const channel of channelsOf(bone)) {
        expect(ROM[bone][channel]?.min, `${bone}.${channel}`).toBeLessThanOrEqual(0);
        expect(ROM[bone][channel]?.max, `${bone}.${channel}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test('the forearm rests fully supinated, so from there it only pronates', () => {
    expect(ROM.forearmL.twist).toMatchObject({ min: -170, max: 0 });
  });

  test('the elbow is a hinge, but the forearm still pronates and supinates', () => {
    expect(isHinge('forearmL')).toBe(true);
    expect(ROM.forearmL.abduct).toBeUndefined();
    expect(termFor('forearmL', 'twist', 40)).toBe('Supination');
    expect(termFor('forearmL', 'twist', -40)).toBe('Pronation');
  });

  test('the words are the clinical ones, and they follow the direction of travel', () => {
    expect(termFor('thighL', 'flex', 90)).toBe('Flexion');
    expect(termFor('thighL', 'flex', -20)).toBe('Extension');
    expect(termFor('upperArmL', 'abduct', 90)).toBe('Abduction');
    expect(termFor('upperArmL', 'abduct', -10)).toBe('Adduction');
    expect(termFor('upperArmL', 'twist', 30)).toBe('External rotation');
    expect(termFor('upperArmL', 'twist', -30)).toBe('Internal rotation');
    expect(termFor('spine', 'twist', 20)).toBe('Left axial rotation');
    // Verified against the solver: positive flex on the foot lifts the toes.
    expect(termFor('footL', 'flex', 15)).toBe('Dorsiflexion');
    expect(termFor('footL', 'flex', -30)).toBe('Plantarflexion');
  });

  test('no slider can reach a joint that lint complains about', () => {
    for (const bone of BONE_IDS) {
      for (const channel of channelsOf(bone)) {
        // No other channel is written, so the joint is straight.
        const { min, max } = rangeAt(bone, channel, 0) as { min: number; max: number };
        for (const value of [min, 0, max]) {
          const issues = validatePose(poseWith(`    ${bone}: { ${channel}: ${value} }`));
          expect(issues.filter((i) => i.code === 'joint-range'), `${bone}.${channel} ${value}`).toEqual([]);
        }
      }
    }
  });
});

describe('a new prop arrives fully specified', () => {
  const ANCHORS: Record<string, Record<string, unknown>> = {
    block: { at: 'handTipL' },
    strap: { from: 'handTipL', to: 'toeL' },
  };

  test('every prop type parses with no undefined number left behind', () => {
    for (const type of ['ground', 'mat', 'block', 'strap', 'wall', 'bolster', 'chair', 'blanket'] as const) {
      const prop = propSchema.parse({ type, ...(ANCHORS[type] ?? {}) }) as Record<string, unknown>;
      for (const [key, value] of Object.entries(prop)) {
        expect(value, `${type}.${key} must not be undefined`).not.toBeUndefined();
      }
    }
  });

  test('the mat a beginner gets is a real mat, not an empty form', () => {
    const mat = propSchema.parse({ type: 'mat' });
    if (mat.type !== 'mat') throw new Error('the mat schema stopped producing a mat');
    expect(mat.width).toBeGreaterThan(0);
    expect(mat.length).toBeGreaterThan(0);
    expect(mat.thickness).toBeGreaterThan(0);
    expect(mat.at).toEqual([0, 0]);
  });
});

describe('the neck is checked, not just the knees', () => {
  const withNeck = (directions: string): ReturnType<typeof parsePose> =>
    parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nfigure:\n  grounded: false\n  aim:\n${directions}\n`, 't.pose.yaml');

  test('a neck turned past its range is an error, and says so', () => {
    const issues = validatePose(withNeck('    head: { azimuth: 0, elevation: 90, twist: 140 }'));
    const rotation = issues.find((i) => i.code === 'cervical-rotation');
    expect(rotation?.severity).toBe('error');
    expect(rotation?.message).toContain('turned');
  });

  test('a head turned within range passes', () => {
    const issues = validatePose(withNeck('    head: { azimuth: 0, elevation: 90, twist: 50 }'));
    expect(issues.filter((i) => i.code === 'cervical-rotation')).toEqual([]);
  });

  test('a head tipped back over a lifted chest is EXTENSION, not rotation', () => {
    // The trap the naive check falls into: comparing facing directions calls this
    // 180 degrees of rotation. A fish pose is not a broken neck.
    const issues = validatePose(
      withNeck('    spine: { azimuth: 180, elevation: 55 }\n    head: { azimuth: 180, elevation: -20 }'),
    );
    expect(issues.filter((i) => i.code === 'cervical-rotation')).toEqual([]);
  });
});
