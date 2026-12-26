import { describe, expect, it } from 'vitest';
import {
  completePose, parseAuthoredPose, serializePose, solvePose, validatePose, type PoseSpecInput, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { apart, bodyFaults, placeOf } from '../../tests/pose-places.js';
import { bundledText } from '../../tests/store-documents.js';
import { claimWords, lostClaims } from './claim-words.js';
import { footingOf, isHeld, landmarkOf, plant, pulledTo, pulledToEnd, release, twinOf, withSide, type PartId, type PullOf } from './drag.js';

const pose = (id: string): PoseSpecInput => parseAuthoredPose(bundledText(id));
const codes = (of: PoseSpecInput): string[] => validatePose(completePose(of)).map(({ code }) => code);

/** A finger that takes a part so much further, in as many pictures, and lifts there. */
const pull = (start: PoseSpecInput, part: PartId, way: Vec3, more: Partial<PullOf> = {}): PoseSpecInput => {
  const of: PullOf = { part, start, bothSides: false, ...more };
  const from = placeOf(start, landmarkOf(part));
  const at = (share: number): Vec3 => [from[0] + way[0] * share, from[1] + way[1] * share, from[2] + way[2] * share];
  let next = start;
  for (let picture = 1; picture <= 20; picture += 1) next = pulledTo(next, of, at(picture / 20));
  return withSide(pulledToEnd(next, of, at(1)), part);
};

const mountain = pose('tadasana');
const warrior = pose('virabhadrasana-b');

describe('the feet', () => {
  it('stay in their places while the hips of Warrior II go down by 10 percent, and the body stays possible', () => {
    const lower = pull(warrior, 'hips', [0, -0.1, 0]);
    expect(placeOf(warrior, 'hipCenter')[1] - placeOf(lower, 'hipCenter')[1]).toBeCloseTo(0.1, 2);
    for (const foot of ['ankleL', 'toeL', 'ankleR', 'toeR'] as const) {
      expect(apart(warrior, lower, foot)).toBeLessThan(0.01);
    }
    expect(bodyFaults(lower)).toEqual([]);
    expect(lower.contact).toEqual(warrior.contact);
  });

  it('leave the floor when they are pulled, and are held again when they come near it', () => {
    const lifted = pull(warrior, 'footL', [0, 0.2, 0]);
    expect(lifted.contact).not.toContain('toeL');
    expect(footingOf(lifted, 'footL')).toBe('free');
    const { ankleL, toeL } = solvePose(completePose(lifted)).landmarks;
    const down = pull(lifted, 'footL', [0, 0.02 - Math.min(ankleL[1], toeL[1]), 0]);
    expect(footingOf(down, 'footL')).toBe('planted');
    expect(Math.min(placeOf(down, 'ankleL')[1], placeOf(down, 'toeL')[1])).toBeCloseTo(0, 2);
    expect(codes(down)).not.toContain('contact-off-ground');
  });

  it('stay on the floor when a finger goes below it', () => {
    const down = pull(warrior, 'footL', [0, -0.3, 0]);
    expect(placeOf(down, 'toeL')[1]).toBeGreaterThan(-0.01);
    expect(footingOf(down, 'footL')).toBe('planted');
  });
});

describe('a side', () => {
  it('that is pulled alone is the one that a symmetric asana shows from then on', () => {
    const one = pull(mountain, 'handR', [-0.1, 0.4, 0]);
    expect(one.shows).toBe('right');
    expect(codes(one)).not.toContain('side-missing');
  });

  it('takes the other along when both are pulled, and the asana stays alike', () => {
    const both = pull(mountain, 'handL', [0.2, 0.5, 0], { bothSides: true });
    expect(placeOf(both, 'handTipL')[1] - placeOf(mountain, 'handTipL')[1]).toBeGreaterThan(0.3);
    expect(placeOf(both, 'handTipR')[1]).toBeCloseTo(placeOf(both, 'handTipL')[1], 5);
    expect(both.shows).toBeUndefined();
    expect(codes(both)).toEqual([]);
  });

  it('has a twin, and the middle has none', () => {
    expect([twinOf('handL'), twinOf('kneeR'), twinOf('hips'), twinOf('head')]).toEqual(['handR', 'kneeL', undefined, undefined]);
  });
});

describe('what the floor holds', () => {
  it('is let go and held again by name', () => {
    const free = release(warrior, 'footL');
    expect(footingOf(free, 'footL')).toBe('resting');
    // Its ankle too: the flat foot rests on it.
    expect(plant(free, 'footL').contact).toEqual(['toeR', 'ankleL', 'toeL']);
  });

  it('keeps the hips fast when it is the trunk, until that is released', () => {
    const corpse = pose('savasana');
    expect(isHeld(corpse, 'hips')).toBe(true);
    expect(isHeld(release(corpse, 'hips'), 'hips')).toBe(false);
    expect(isHeld(warrior, 'hips')).toBe(false);
  });
});

describe('what an asana asks for', () => {
  it('is said in plain words when a pull has made it untrue', () => {
    expect(lostClaims(warrior)).toBeUndefined();
    const text = lostClaims(pull(warrior, 'handL', [-0.1, 0.35, 0]));
    expect(text).toMatch(/^Different from what this asana asks for: .+\.$/);
    expect(text).not.toMatch(/[A-Z]\w*[LR]\b|handTip|within/);
  });

  it.each<[NonNullable<PoseSpecInput['expect']>[number], string]>([
    [{ touch: ['wristL', 'wristR'] }, 'the wrists no longer touch'],
    [{ apart: ['toeL', 'toeR'], atLeast: 1 }, 'the feet are too near to each other'],
    [{ onFloor: 'headTop' }, 'the top of the head is no longer on the floor'],
    [{ offFloor: 'toeL', atLeast: 0.5 }, 'the left foot is too near to the floor'],
    [{ level: ['handTipL', 'kneeR'] }, 'the left hand and the right knee are no longer level'],
    [{ stacked: ['headCenter', 'toeL'] }, 'the head is no longer over the left foot'],
    [{ straight: 'kneeR' }, 'the right knee is no longer straight'],
    [{ bent: 'elbowR', atLeast: 45 }, 'the right elbow is no longer bent enough'],
    [{ twist: 90 }, 'the chest is no longer turned far enough'],
    [{ faces: 'up' }, 'the chest no longer faces up'],
  ])('has words for %o', (claim, words) => {
    const findings = validatePose(completePose({ ...warrior, expect: [claim] }));
    expect(findings.flatMap((finding) => claimWords(finding) ?? [])).toEqual([words]);
  });
});

it('gives the same asana, letter by letter, for a finger that rests where it is', () => {
  const start = warrior;
  const still = pulledTo(start, { part: 'handL', start, bothSides: false }, placeOf(start, 'handTipL'));
  expect(still).toBe(start);
  expect(serializePose(still)).toBe(serializePose(start));
});
