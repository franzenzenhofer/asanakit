import { describe, expect, it } from 'vitest';
import {
  completePose, parseAuthoredPose, serializePose, solvePose, validatePose, type LandmarkId, type PoseSpecInput, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { apart, bodyFaults, placeOf } from '../../tests/pose-places.js';
import { bundledText } from '../../tests/store-documents.js';
import { withTrueClaims } from './claims.js';
import { footingOf, isHeld, landmarkOf, PART_IDS, plant, pulledTo, pulledToEnd, release, twinOf, withSide, type PartId, type PullOf } from './drag.js';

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
    expect(bodyFaults(withTrueClaims(lower, warrior, warrior))).toEqual([]);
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

  it('keep what their author said of them when they slide on the floor', () => {
    const wider = pull(warrior, 'footL', [0.02, 0, 0]);
    expect(wider).not.toBe(warrior);
    expect(wider.contact).toEqual(warrior.contact);
  });

  it('stay on the floor when a finger goes below it', () => {
    const down = pull(warrior, 'footL', [0, -0.3, 0]);
    expect(placeOf(down, 'toeL')[1]).toBeGreaterThan(-0.01);
    expect(footingOf(down, 'footL')).toBe('planted');
  });
});

it('pulls, releases and holds parts of an asana whose author names no contact', () => {
  const bare = { ...warrior };
  delete bare.contact;
  expect(placeOf(pull(bare, 'handL', [0, 0.1, 0]), 'handTipL')[1]).toBeCloseTo(placeOf(bare, 'handTipL')[1] + 0.1, 2);
  expect(release(bare, 'footL').contact).toEqual([]);
  expect(plant(bare, 'footL').contact).toContain('toeL');
});

describe('a side', () => {
  it('is the left when a part without one makes an asana unlike', () => {
    const aside = pull(mountain, 'hips', [-0.05, 0, 0]);
    expect(aside.shows).toBe('left');
    expect(codes(aside)).not.toContain('side-missing');
  });

  it('is shown no more by an asana that has become alike', () => {
    expect(withSide({ ...mountain, shows: 'left' }, 'handL')).toEqual(mountain);
  });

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
    expect(isHeld(corpse, 'handL')).toBe(false);
  });
});

describe('the floor of a pull is the floor of lint', () => {
  /** What lint finds in the air when the asana says that these points are on the floor. */
  const inTheAir = (of: PoseSpecInput, contact: readonly LandmarkId[]): readonly LandmarkId[] =>
    validatePose(completePose({ ...of, contact: [...contact] })).flatMap((issue) => (issue.code === 'contact-off-ground' ? [issue.landmark] : []));

  // Lying, sitting, kneeling and standing. The head of somebody who lies was pushed into the mat, and lifted the body off it.
  it.each(['savasana', 'janu-sirsasana-a', 'baddha-konasana', 'supta-virasana', 'salabhasana', 'marichyasana-a', 'virabhadrasana-b'])(
    'in %s no part goes below it, and what lies on it is held there', (id) => {
      const start = pose(id);
      for (const part of PART_IDS.filter((one) => !isHeld(start, one))) {
        const down = pull(start, part, [0, -placeOf(start, landmarkOf(part))[1] - 0.3, 0]);
        expect(inTheAir(down, down.contact ?? []), part).toEqual([]);
        if (down !== start) expect(footingOf(down, part), part).not.toBe('resting');
      }
    });

  it('lies under the skin: an elbow on the mat rests there, though its joint is above it, and can be held', () => {
    const corpse = pose('savasana');
    expect(inTheAir(corpse, ['elbowL'])).toEqual([]);
    expect(footingOf(corpse, 'elbowL')).toBe('resting');
    expect(plant(corpse, 'elbowL').contact).toContain('elbowL');
  });

  it('holds no wrist that is in the air while the fingers are down', () => {
    const down = pull(pose('janu-sirsasana-a'), 'handL', [0, -1, 0]);
    expect(down.contact).toContain('handTipL');
    expect(inTheAir(down, ['wristL'])).toEqual(['wristL']);
    expect(down.contact).not.toContain('wristL');
  });
});

it('gives the same asana, letter by letter, for a finger that rests where it is', () => {
  const start = warrior;
  const still = pulledTo(start, { part: 'handL', start, bothSides: false }, placeOf(start, 'handTipL'));
  expect(still).toBe(start);
  expect(serializePose(still)).toBe(serializePose(start));
});
