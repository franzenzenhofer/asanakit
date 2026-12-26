import { describe, expect, test } from 'vitest';
import { headFrame } from '../core/head.js';
import type { Skeleton } from '../core/types.js';
import { dot3, normalize3, sub3, type Vec3 } from '../core/vec3.js';
import { DRISHTI_IDS, type DrishtiId, parsePose } from '../format/index.js';
import { solvePose } from '../solve.js';
import { type Gaze, gazeOf } from './gaze.js';

const figureOf = (figure = ''): Skeleton =>
  solvePose(parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nfigure: { ${figure} }\n`, 't.pose.yaml'));

const gazeIn = (skeleton: Skeleton, drishti: DrishtiId): Gaze => {
  const gaze = gazeOf(drishti, skeleton);
  if (gaze === null) throw new Error(`${drishti} has no line`);
  return gaze;
};

const expectSame = (actual: Vec3, expected: Vec3): void => actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i] ?? NaN, 9));

const expectToward = ({ eyes, direction }: Gaze, target: Vec3): void => expectSame(direction, normalize3(sub3(target, eyes)));

const ONE_ARM_UP = 'upperArmL: { abduct: 10 }, upperArmR: { abduct: 170 }';
const ARMS_OUT = 'upperArmL: { abduct: 90 }, upperArmR: { abduct: 90 }';

describe('a gaze at a part of the body', () => {
  test('the hand is the upper one', () => {
    const skeleton = figureOf(`joints: { ${ONE_ARM_UP} }`);
    expectToward(gazeIn(skeleton, 'hastagra'), skeleton.landmarks.handTipR);
  });

  test('of two level hands it is the one the face is turned to', () => {
    const skeleton = figureOf(`joints: { ${ARMS_OUT}, head: { twist: 60 } }`);
    expectToward(gazeIn(skeleton, 'hastagra'), skeleton.landmarks.handTipL);
  });

  test('two hands that the face is turned to alike are looked at in their middle', () => {
    const skeleton = figureOf(`joints: { ${ARMS_OUT} }`);
    expect(gazeIn(skeleton, 'hastagra').direction[0]).toBeCloseTo(0, 9);
  });

  test('the toes are those of the raised foot', () => {
    const skeleton = figureOf('joints: { thighL: { flex: 80 } }');
    expectToward(gazeIn(skeleton, 'padayoragra'), skeleton.landmarks.toeL);
  });

  test('a foot drawn up in half lotus is not meant: the toes are those of the straight leg', () => {
    const skeleton = figureOf('joints: { thighL: { flex: 60 }, shinL: 130 }');
    expect(skeleton.landmarks.toeL[1]).toBeGreaterThan(skeleton.landmarks.toeR[1] + 0.1);
    expectToward(gazeIn(skeleton, 'padayoragra'), skeleton.landmarks.toeR);
  });

  test('the navel is at the height of the waist', () => {
    const skeleton = figureOf();
    expectToward(gazeIn(skeleton, 'nabhi'), skeleton.landmarks.waist);
  });

  test('the thumbs are looked at in their middle, and the line knows how far they are', () => {
    const { direction, distance } = gazeIn(figureOf('joints: { upperArmL: 90, upperArmR: 90 }'), 'angustha-madhya');
    expect(direction[0]).toBeCloseTo(0, 9);
    expect(direction[2]).toBeGreaterThan(0.9);
    expect(distance).toBeGreaterThan(0.2);
  });
});

describe('a gaze that is a direction', () => {
  test('up is up in the room, wherever the face points', () => {
    expect(gazeIn(figureOf('root: { pitch: 90 }'), 'urdhva').direction).toEqual([0, 1, 0]);
  });

  test('at the tip of the nose the line goes through it', () => {
    const skeleton = figureOf('joints: { head: { flex: 20, twist: 30 } }');
    expectToward(gazeIn(skeleton, 'nasagra'), headFrame(skeleton).nose);
  });

  test('between the eyebrows the eyes turn up as far as they turn down to the nose', () => {
    const skeleton = figureOf('root: { pitch: 40 }');
    const { forward, up } = headFrame(skeleton);
    const [nose, brows] = [gazeIn(skeleton, 'nasagra').direction, gazeIn(skeleton, 'bhrumadhya').direction];
    expect(dot3(brows, forward)).toBeCloseTo(dot3(nose, forward), 9);
    expect(dot3(brows, up)).toBeCloseTo(-dot3(nose, up), 9);
  });

  test.each([[50, 1], [-50, -1]])('with the head turned by %i degrees, far to the side is further to that side', (twist, sign) => {
    const skeleton = figureOf(`joints: { head: { twist: ${twist} } }`);
    expect(Math.sign(dot3(gazeIn(skeleton, 'parsva').direction, headFrame(skeleton).left))).toBe(sign);
  });

  test('a face straight ahead does not say which side is meant, so there is no line', () => {
    expect(gazeOf('parsva', figureOf())).toBeNull();
  });
});

test.each(DRISHTI_IDS)('%s of the mirrored figure is the mirrored line', (drishti) => {
  const figure = figureOf(
    'joints: { upperArmL: { flex: 40, abduct: 120 }, upperArmR: { abduct: 80 }, thighR: { flex: 70, abduct: 20 }, head: { flex: 10, twist: 40 } }',
  );
  // Written out by hand, so that this test is about the gaze and not about `mirrorPose`.
  const otherWay = figureOf(
    'joints: { upperArmR: { flex: 40, abduct: 120 }, upperArmL: { abduct: 80 }, thighL: { flex: 70, abduct: 20 }, head: { flex: 10, twist: -40 } }',
  );
  const [gaze, mirrored] = [gazeIn(figure, drishti), gazeIn(otherWay, drishti)];
  const [x, y, z] = gaze.direction;
  expectSame(mirrored.direction, [-x, y, z]);
  expectSame(mirrored.eyes, [-gaze.eyes[0], gaze.eyes[1], gaze.eyes[2]]);
  if (gaze.distance === Infinity) expect(mirrored.distance).toBe(Infinity);
  else expect(mirrored.distance).toBeCloseTo(gaze.distance, 9);
});
