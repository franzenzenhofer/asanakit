import { describe, expect, it } from 'vitest';
import { jointAngle, parseAuthoredPose, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { apart, placeOf } from '../../tests/pose-places.js';
import { bundledText } from '../../tests/store-documents.js';
import { PART_IDS, type PartId } from './drag.js';
import { jointsAt, nudged, nudgeWords, type Movement } from './nudge.js';

const pose = (id: string): PoseSpecInput => parseAuthoredPose(bundledText(id));
const mountain = pose('tadasana');
const warrior = pose('virabhadrasana-b');

const movement = (of: PoseSpecInput, part: PartId, word: string): Movement => {
  const found = jointsAt(of, part).flatMap(({ movements }) => movements).find(({ less, more }) => less.word === word || more.word === word);
  if (found === undefined) throw new Error(`no button "${word}" for ${part}`);
  return found;
};

/** One tap on the button with this word. */
const tap = (of: PoseSpecInput, part: PartId, word: string, sides: 'one' | 'both' = 'one'): PoseSpecInput => {
  const found = movement(of, part, word);
  return nudged(of, { part, movement: found, way: found.less.word === word ? 'less' : 'more', bothSides: sides === 'both' });
};

const words = (of: PoseSpecInput, part: PartId): string[] =>
  jointsAt(of, part).map(({ name, movements }) => `${name}: ${movements.map(({ less, more }) => `${less.word} / ${more.word}`).join(', ')}`);

describe('the buttons of a part', () => {
  it('say in plain words what the joints do that move it, joint by joint', () => {
    expect(words(warrior, 'kneeR')).toEqual([
      'Right knee: Straighten / Bend, Turn shin in / Turn shin out',
      'Right hip: Away from chest / Toward chest, To the middle / Out to the side, Turn in / Turn out',
    ]);
    expect(words(mountain, 'elbowL')).toEqual([
      'Left elbow: Straighten / Bend', 'Left shoulder: Down, then back / Forward, then up, Toward body / Away from body',
    ]);
    expect(words(mountain, 'head')).toEqual([
      'Head: Lift chin / Tuck chin, Tilt right / Tilt left, Turn right / Turn left', 'Neck: Bend back / Bend forward, Bend right / Bend left',
    ]);
  });

  it('are there for every part of every one of these asanas', () => {
    for (const of of [mountain, warrior, pose('adho-mukha-svanasana'), pose('savasana')]) {
      for (const part of PART_IDS) expect(jointsAt(of, part).length, part).toBeGreaterThan(0);
    }
  });

  it('leave out an arm that goes forward when it is held out to the side: it would only spin', () => {
    expect(words(warrior, 'elbowL').join()).not.toContain('Forward, then up');
    expect(words(mountain, 'elbowL').join()).toContain('Forward, then up');
  });

  it('leave out a turn that nobody sees, because what hangs on the bone is in line with it', () => {
    expect(words(mountain, 'kneeL').join()).not.toMatch(/Turn (in|out|shin)/);
    expect(words(mountain, 'elbowL').join()).not.toContain('Turn out');
    expect(words(tapped(mountain, 'elbowL', 'Bend', 6), 'elbowL').join()).toContain('Turn in / Turn out');
  });

  it('turn the shin only when the knee is bent so far that it turns freely', () => {
    const bent = tapped(mountain, 'kneeL', 'Bend', 5);
    expect(jointAngle(bent, 'shinL', 'flex').value).toBe(25);
    expect(words(bent, 'kneeL').join()).not.toContain('Turn shin');
    expect(words(tap(bent, 'kneeL', 'Bend'), 'kneeL').join()).toContain('Turn shin in / Turn shin out');
  });

  it('turn the thumb out only while the arm is not held out to the side', () => {
    const bentHand = (of: PoseSpecInput): PoseSpecInput => tapped(of, 'handL', 'Bend back', 4);
    expect(words(bentHand(mountain), 'handL').join()).toContain('Turn thumb in / Turn thumb out');
    expect(words(bentHand(warrior), 'handL').join()).not.toContain('thumb in');
  });
});

const tapped = (of: PoseSpecInput, part: PartId, word: string, times: number): PoseSpecInput =>
  Array.from({ length: times }).reduce<PoseSpecInput>((next) => tap(next, part, word), of);

describe('a tap', () => {
  it('straightens the front knee of Warrior II by 5 degrees over both feet', () => {
    const next = tap(warrior, 'kneeR', 'Straighten');
    expect(jointAngle(next, 'shinR', 'flex').value).toBe(85);
    for (const foot of ['toeL', 'toeR'] as const) expect(apart(warrior, next, foot)).toBeLessThan(0.01);
    expect(next.contact).toEqual(warrior.contact);
  });

  it('changes nothing at the end of the joint, and the button knows it', () => {
    const straight = tapped(warrior, 'kneeR', 'Straighten', 20);
    const { less, more } = movement(straight, 'kneeR', 'Straighten');
    expect([less.isAtLimit, more.isAtLimit]).toEqual([true, false]);
    expect(tap(straight, 'kneeR', 'Straighten')).toBe(straight);
  });

  it('says which side the asana shows once it is not alike any more, and lets a lifted foot go', () => {
    const next = tapped(mountain, 'kneeL', 'Toward chest', 6);
    expect(next.shows).toBe('left');
    expect(placeOf(next, 'toeL')[1]).toBeGreaterThan(0.03);
    expect(next.contact).toContain('toeR');
    expect(next.contact).not.toContain('toeL');
  });

  it('moves the other side along', () => {
    const next = tap(mountain, 'elbowL', 'Away from body', 'both');
    expect(placeOf(next, 'handTipL')[1]).toBeCloseTo(placeOf(next, 'handTipR')[1], 5);
    expect(apart(mountain, next, 'handTipR')).toBeGreaterThan(0.02);
    expect(next.shows).toBeUndefined();
  });

  it('on the trunk moves what the head and the hands hang on', () => {
    const next = tap(mountain, 'hips', 'Tilt forward');
    expect(placeOf(next, 'headTop')[2]).toBeGreaterThan(placeOf(mountain, 'headTop')[2] + 0.02);
    expect(next.contact).toEqual(mountain.contact);
  });
});

describe('what is said after a tap', () => {
  const said = (of: PoseSpecInput, part: PartId, word: string, sides: 'one' | 'both' = 'one'): string => {
    const found = movement(of, part, word);
    const nudge = { part, movement: found, way: found.less.word === word ? 'less' : 'more', bothSides: sides === 'both' } as const;
    return nudgeWords(of, nudged(of, nudge), nudge);
  };

  it('is the joint, the change and the angle', () => {
    expect(said(warrior, 'kneeR', 'Straighten')).toBe('Right knee, bent less, 85 degrees.');
    expect(said(warrior, 'kneeR', 'Bend')).toBe('Right knee, bent more, 95 degrees.');
    expect(said(mountain, 'kneeL', 'Bend', 'both')).toBe('Left knee, bent more, 5 degrees. The right side too.');
    expect(said(mountain, 'kneeR', 'Bend', 'both')).toBe('Right knee, bent more, 5 degrees. The left side too.');
    expect(said(mountain, 'head', 'Tuck chin', 'both')).toBe('Head, tuck chin, 5 degrees.');
    expect(said(mountain, 'head', 'Lift chin')).toBe('Head, lift chin, minus 5 degrees.');
    const nodding: PoseSpecInput = { ...mountain, figure: { joints: { neck: { flex: -4 } } } };
    expect(said(nodding, 'head', 'Bend forward')).toBe('Neck, bend forward, 1 degree.');
  });

  it('is that nothing moved, when something is in the way', () => {
    const straight = tapped(warrior, 'kneeR', 'Straighten', 20);
    expect(said(straight, 'kneeR', 'Straighten')).toMatch(/^Right knee, \d degrees?\. It does not go further that way\.$/);
  });
});
