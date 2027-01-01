import { BONE_IDS, completePose, isHinge, parseAuthoredPose, ROM, solvePose, validatePose, type LandmarkId, type PoseSpecInput, type Skeleton } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { bundledText } from '../../tests/store-documents.js';
import { findsMore, givenAs, givenBy, hasOtherSide, jointDials, PART_CHOICES, turned, type BodyPart, type JointDial } from './joint-dials.js';

const written = (figure = ''): PoseSpecInput => parseAuthoredPose(`asanakit: 4\nkind: pose\nid: t\nname: T\n${figure === '' ? '' : `figure: ${figure}\n`}`);
const bundled = (id: string): PoseSpecInput => parseAuthoredPose(bundledText(id));
const solved = (pose: PoseSpecInput): Skeleton => solvePose(completePose(pose));

const dial = (asana: PoseSpecInput, part: BodyPart, key: string): JointDial => {
  const found = jointDials(asana, part).find((one) => one.key === key);
  if (found === undefined) throw new Error(`${part} has no ${key}`);
  return found;
};

const isMoved = (before: PoseSpecInput, after: PoseSpecInput): boolean => {
  const [one, other] = [solved(before).landmarks, solved(after).landmarks];
  return (Object.keys(one) as LandmarkId[]).some((id) => Math.hypot(...one[id].map((at, axis) => at - (other[id][axis] ?? 0))) > 0.001);
};

describe('the joints to choose from', () => {
  it('are the whole figure and every bone of the rig by the name of its joint, each once', () => {
    expect(PART_CHOICES.map(({ value }) => value)).toEqual(['whole', ...BONE_IDS]);
    expect(new Set(PART_CHOICES.map(({ label }) => label)).size).toBe(BONE_IDS.length + 1);
    expect(PART_CHOICES).toContainEqual({ value: 'shinL', label: 'Left knee' });
  });

  it('have another side or not', () => {
    expect((['shinL', 'spine', 'whole'] as const).map(hasOtherSide)).toEqual([true, false, false]);
  });
});

describe('a joint with angles', () => {
  it('has a slider for each movement of its joint, with the terms, the range and the amount', () => {
    const knee = written('{ joints: { shinL: 80 } }');
    expect(givenBy(knee, 'shinL')).toBe('joint');
    expect(jointDials(knee, 'shinL').map(({ label }) => label)).toEqual(['Flexion / Extension', 'External rotation / Internal rotation']);
    expect(dial(knee, 'shinL', 'flex')).toMatchObject({ amount: 80, span: { min: -8, max: 160 }, words: 'Flexion 80°', note: 'Range: extension 8° to flexion 160°.' });
    expect(dial(written('{ joints: { shinL: -5 } }'), 'shinL', 'flex').words).toBe('Extension 5°');
    expect(dial(written(), 'shinL', 'flex')).toMatchObject({ amount: 0, words: '0°' });
  });

  it.each([
    [0, -10, 23], [5, -10, 23], [10, -14, 27], [17.5, -20, 34], [30, -30, 45], [90, -30, 45],
  ])('lets a knee that is bent by %d degrees turn from %d to %d, as lint does', (flex, min, max) => {
    const twist = dial(written(`{ joints: { shinL: { flex: ${flex} } } }`), 'shinL', 'twist');
    expect(twist).toMatchObject({ span: { min, max }, note: `Range: internal rotation ${-min}° to external rotation ${max}°.` });
    const findings = (degrees: number): string[] =>
      validatePose(completePose(turned(written(`{ joints: { shinL: { flex: ${flex} } } }`), { part: 'shinL', key: 'twist', sides: 'one' }, degrees)))
        .map(({ code }) => code).filter((code) => code === 'joint-range');
    expect([min - 1, min, max, max + 1].map((degrees) => findings(degrees).length)).toEqual([1, 0, 0, 1]);
  });

  it('keeps the turn of a knee that is straightened, and the body check speaks of it, as of every angle beyond its range', () => {
    const bent = written('{ joints: { shinL: { flex: 40, twist: 40 } } }');
    const straight = turned(bent, { part: 'shinL', key: 'flex', sides: 'one' }, 0);
    expect(straight.figure?.joints?.shinL).toMatchObject({ twist: 40 });
    expect(dial(straight, 'shinL', 'twist')).toMatchObject({ amount: 40, span: { min: -10, max: 23 }, limits: { min: -360, max: 360 }, words: 'External rotation 40°' });
    expect(findsMore(bent, straight, undefined)).toBe(true);
  });

  it('says from where it counts when clinics count from elsewhere', () => {
    expect(dial(written(), 'forearmL', 'twist').note).toBe(`Range: pronation 170° to 0°. ${ROM.forearmL.twist?.zero ?? ''}`);
  });

  it('shows a sideways bend that a knee cannot do, without a slider, until it is taken out', () => {
    const bent = written('{ joints: { shinL: { flex: 80, abduct: 12.34 } } }');
    const sideways = dial(bent, 'shinL', 'abduct');
    expect(sideways).toMatchObject({ amount: 12.3, words: 'Abduction 12.3°' });
    expect(sideways.span).toBeUndefined();
    expect(jointDials(turned(bent, { part: 'shinL', key: 'abduct', sides: 'one' }, 0), 'shinL').map(({ key }) => key)).toEqual(['flex', 'twist']);
  });

  it('never shows 0 for a sideways bend that is there, however small it is', () => {
    const bent = (abduct: number): PoseSpecInput => written(`{ joints: { shinL: { flex: 80, abduct: ${abduct} } } }`);
    expect([0.0123, -0.34, 1.19].map((abduct) => dial(bent(abduct), 'shinL', 'abduct').words)).toEqual(['Abduction 0.01°', 'Adduction 0.3°', 'Abduction 1.2°']);
  });

  it('turns by what was asked for and leaves the other angles', () => {
    const hip = written('{ joints: { thighL: { flex: 30, twist: 10 } } }');
    expect(turned(hip, { part: 'thighL', key: 'abduct', sides: 'one' }, 40).figure?.joints).toEqual({ thighL: { flex: 30, abduct: 40, twist: 10 } });
  });
});

describe('a bone with a direction', () => {
  const arm = (direction: string): PoseSpecInput => written(`{ aim: { upperArmL: ${direction} } }`);

  it.each([
    ['{ azimuth: 40, elevation: 10 }', ["40° to the figure's left", '10° up', 'none']],
    ['{ azimuth: -40, elevation: -10, twist: 20 }', ["40° to the figure's right", '10° down', '20° toward external rotation']],
    ['{ elevation: 0, twist: -20 }', ['to the front', 'level', '20° toward internal rotation']],
    ['{ azimuth: 180, elevation: 0 }', ['to the back', 'level', 'none']],
    ['{ azimuth: 270, elevation: 0, twist: 350 }', ["90° to the figure's right", 'level', '10° toward internal rotation']],
  ])('%s is said in words', (direction, words) => {
    expect(givenBy(arm(direction), 'upperArmL')).toBe('aim');
    expect(jointDials(arm(direction), 'upperArmL').map((one) => one.words)).toEqual(words);
  });

  it('has no azimuth straight up or down, and says so', () => {
    expect(dial(arm('{ elevation: 90 }'), 'upperArmL', 'azimuth')).toMatchObject({ isFixed: true, note: 'A bone that points straight up has no azimuth.' });
    expect(dial(arm('{ elevation: -90 }'), 'upperArmL', 'azimuth').note).toBe('A bone that points straight down has no azimuth.');
    expect(dial(arm('{ elevation: 89 }'), 'upperArmL', 'azimuth').isFixed).toBeUndefined();
  });

  it('goes where the words say', () => {
    const level = arm('{ elevation: 0 }');
    const tip = (key: 'azimuth' | 'elevation', value: number): readonly number[] =>
      solved(turned(level, { part: 'upperArmL', key, sides: 'one' }, value)).landmarks.elbowL.map((at, axis) => at - (solved(level).landmarks.elbowL[axis] ?? 0));
    // The left of a figure that faces the camera is where x grows.
    expect(tip('azimuth', 40)[0]).toBeGreaterThan(0.05);
    expect(tip('elevation', 40)[1]).toBeGreaterThan(0.05);
  });
});

describe('both sides', () => {
  const both = (asana: PoseSpecInput, key: JointDial['key'], value: number): PoseSpecInput => turned(asana, { part: 'thighL', key, sides: 'both' }, value);

  it('get the same angle, and a direction goes to the other side', () => {
    expect(both(written(), 'flex', 40).figure?.joints).toEqual({ thighL: 40, thighR: 40 });
    const aimed = both(written('{ aim: { thighL: { elevation: 0 }, thighR: { elevation: 0 } } }'), 'azimuth', 30);
    expect(aimed.figure?.aim).toMatchObject({ thighL: { azimuth: 30 }, thighR: { azimuth: -30 } });
  });

  it('keep what is not turned, also when the other side is given in the other way', () => {
    const mixed = written('{ joints: { thighL: 20 }, aim: { thighR: { azimuth: 0, elevation: -50, twist: 15 } } }');
    const after = both(mixed, 'abduct', 10);
    expect(givenBy(after, 'thighR')).toBe('joint');
    expect(dial(after, 'thighR', 'abduct').amount).toBe(10);
    expect(dial(after, 'thighR', 'flex').amount).toBeGreaterThan(35);
    expect(dial(after, 'thighR', 'twist').amount).not.toBe(0);
  });
});

describe('the whole figure', () => {
  it('hangs on nothing and turns in the room', () => {
    expect(givenBy(written(), 'whole')).toBeUndefined();
    const leaning = turned(written('{ root: { yaw: 30 } }'), { part: 'whole', key: 'pitch', sides: 'one' }, -20);
    expect(jointDials(leaning, 'whole').map(({ words }) => words)).toEqual(['30° toward its left', '20° back', 'not turned']);
  });

  it('goes where the words say', () => {
    const landmarks = (key: 'yaw' | 'pitch' | 'roll'): Skeleton['landmarks'] => solved(turned(written(), { part: 'whole', key, sides: 'one' }, 30)).landmarks;
    const toe = landmarks('yaw').toeL;
    const ankle = landmarks('yaw').ankleL;
    expect(toe[0] - ankle[0]).toBeGreaterThan(0.01);
    expect(landmarks('pitch').headTop[2] - landmarks('pitch').hipCenter[2]).toBeGreaterThan(0.1);
    expect(landmarks('roll').shoulderL[1]).toBeGreaterThan(landmarks('roll').shoulderR[1]);
  });
});

describe('from a direction to joint angles', () => {
  it('leaves every figure of a few asanas where it is, and back again', () => {
    for (const id of ['virabhadrasana-b', 'agnistambhasana', 'utthita-trikonasana']) {
      const asana = bundled(id);
      for (const bone of BONE_IDS.filter((one) => givenBy(asana, one) === 'aim')) {
        const angles = givenAs(asana, bone, 'joint', 'one');
        expect([givenBy(angles, bone), isMoved(asana, angles)], `${id} ${bone}`).toEqual(['joint', false]);
        expect(isMoved(asana, givenAs(angles, bone, 'aim', 'one')), `${id} ${bone} back`).toBe(false);
      }
    }
  });

  it('tells when the body check finds something that it did not find before, and nothing else', () => {
    const asana = bundled('utthita-parsvakonasana');
    const knee = givenAs(asana, 'shinR', 'joint', 'one');
    expect(isHinge('shinR')).toBe(true);
    expect(dial(knee, 'shinR', 'abduct').amount).not.toBe(0);
    expect(findsMore(asana, knee, asana)).toBe(true);
    expect(findsMore(knee, asana, asana)).toBe(false);
    const warrior = bundled('tadasana');
    expect(findsMore(warrior, warrior, undefined)).toBe(false);
  });
});

describe('a joint that is turned', () => {
  const held: PoseSpecInput = { ...written(), contact: ['ankleL', 'toeL', 'ankleR', 'toeR'] };

  it('takes its foot from the floor, and nobody is asked about it', () => {
    const up = turned(held, { part: 'thighR', key: 'flex', sides: 'one' }, 80);
    expect(up.contact).toEqual(['ankleL', 'toeL']);
    expect(up.shows).toBe('right');
    expect(findsMore(held, up, undefined)).toBe(false);
    expect(turned(up, { part: 'thighR', key: 'flex', sides: 'one' }, 0).contact).toEqual(['ankleL', 'toeL', 'ankleR', 'toeR']);
  });

  it('of the trunk leaves the hold of the feet on the floor as it is', () => {
    expect(turned(held, { part: 'spine', key: 'flex', sides: 'one' }, 20).contact).toEqual(held.contact);
  });
});
