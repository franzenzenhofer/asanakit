import { describe, expect, it } from 'vitest';
import { radToDeg } from '../core/angles.js';
import { conjugateQuat, mulQuat, type Quat } from '../core/quat.js';
import { parsePose, type PoseSpec } from '../format/index.js';
import { solvePose } from '../solve.js';
import { interpolatePose } from './interpolate.js';

const pose = (id: string, rest: string): PoseSpec => parsePose(`{ asanakit: 4, kind: pose, id: ${id}, name: ${id.toUpperCase()}, ${rest} }`);

const STANDING = pose('standing', 'figure: {}');
const KNEE_UP = pose('knee-up', 'shows: left, figure: { joints: { thighL: 90, shinL: 90 } }');

describe('interpolatePose', () => {
  it('gives each pose as it is at its end', () => {
    expect(interpolatePose(STANDING, KNEE_UP, 0)).toBe(STANDING);
    expect(interpolatePose(STANDING, KNEE_UP, 1)).toBe(KNEE_UP);
  });

  it('turns the joints in between, and leaves the others at rest', () => {
    const { id, name, figure } = interpolatePose(STANDING, KNEE_UP, 1 / 3);
    expect({ id, name }).toEqual({ id: 'standing-to-knee-up-33', name: 'STANDING to KNEE-UP, 33 %' });
    expect(figure.joints).toEqual({ thighL: 30, shinL: 30 });
    expect(figure.aim).toEqual({});
  });

  it.each([-0.1, 1.1, Number.NaN])('refuses a share of %d', (t) => {
    expect(() => interpolatePose(STANDING, KNEE_UP, t)).toThrow(`from 0 to 1, got ${t}`);
  });

  it('refuses two figures of different size', () => {
    const small = pose('small', 'figure: { root: { scale: 0.5 } }');
    expect(() => interpolatePose(STANDING, small, 0.5)).toThrow('"standing" to "small": their figures have the scales 1 and 0.5');
  });

  it('writes a bone as a direction if one of the poses does', () => {
    const aimed = pose('aimed', 'figure: { aim: { upperArmL: { azimuth: 0, elevation: 0 } } }');
    const { joints, aim } = interpolatePose(STANDING, aimed, 0.5).figure;
    expect(joints).toEqual({});
    expect(aim).toEqual({ upperArmL: { azimuth: 0, elevation: -45, twist: 0 } });
  });
});

describe('the whole body on the way', () => {
  const rootAt = (a: string, b: string, t: number): PoseSpec['figure']['root'] =>
    interpolatePose(pose('a', `figure: { ${a} }`), pose('b', `figure: { ${b} }`), t).figure.root;

  it('turns the shorter way round', () => {
    expect(rootAt('root: { yaw: 170 }', 'root: { yaw: -150 }', 0.5).yaw).toBe(-170);
    expect(rootAt('root: { yaw: -150 }', 'root: { yaw: 170 }', 0.5).yaw).toBe(-170);
  });

  it('folds forward to be upside down, however the pose spells it', () => {
    expect(rootAt('', 'root: { roll: 180 }', 0.5)).toMatchObject({ yaw: 90, pitch: 90, roll: 0 });
    expect(rootAt('', 'root: { pitch: 180 }', 0.5)).toMatchObject({ yaw: 0, pitch: 90, roll: 0 });
  });

  it('goes to the back by the left, and by the right with a figure that shows its left side', () => {
    const yawAt = (shows: string, from: number, to: number): number => {
      const [a, b] = [from, to].map((yaw) => pose('p', `${shows} figure: { root: { yaw: ${yaw} }, joints: { thighL: 50 } }`)) as [PoseSpec, PoseSpec];
      return interpolatePose(a, b, 0.25).figure.root.yaw;
    };
    expect([yawAt('shows: right,', 0, 180), yawAt('shows: right,', 180, 0)]).toEqual([45, 135]);
    expect([yawAt('shows: left,', 0, 180), yawAt('shows: left,', 180, 0)]).toEqual([-45, -135]);
  });

  /** How far one figure is turned against the other in the room, in degrees. */
  const turnBetween = (a: PoseSpec, b: PoseSpec): number => {
    const [from, to] = [a, b].map((at) => solvePose(at).bones.pelvis.orientation) as [Quat, Quat];
    const [x, y, z, w] = mulQuat(conjugateQuat(from), to);
    return 2 * radToDeg(Math.atan2(Math.hypot(x, y, z), Math.abs(w)));
  };

  const turned = (root: string): PoseSpec => pose('turned', `figure: { root: { ${root} } }`);

  it('goes the short way when it lies on its side', () => {
    const [a, b] = [turned('roll: 89'), turned('roll: 91')];
    const half = interpolatePose(a, b, 0.5);
    expect(turnBetween(a, half)).toBeCloseTo(1, 4);
    expect(turnBetween(half, b)).toBeCloseTo(1, 4);
    expect(solvePose(half).landmarks.headTop[0]).toBeLessThan(0);
  });

  it('stays near two bodies that are near each other, whichever way they are turned', () => {
    const circle = [0, 44, 46, 89, 91, 134, 136, 179, 181, 269, 271, 315];
    for (const yaw of [0, 100, 179]) {
      for (const pitch of circle) {
        for (const roll of circle) {
          const [a, b] = [turned(`yaw: ${yaw}, pitch: ${pitch}, roll: ${roll}`), turned(`yaw: ${yaw + 2}, pitch: ${pitch + 2}, roll: ${roll + 2}`)];
          const [way, half] = [turnBetween(a, b), interpolatePose(a, b, 0.5)];
          const name = `${yaw} ${pitch} ${roll}`;
          expect(turnBetween(a, half), name).toBeLessThan(way * 0.51 + 0.001);
          expect(turnBetween(half, b), name).toBeLessThan(way * 0.51 + 0.001);
        }
      }
    }
  });

  it('turns around and folds without going over its side, also with a hip a little higher than the other', () => {
    for (const lean of [0, 5, -20]) {
      const [a, b] = [turned(`roll: ${lean}`), turned(`yaw: 180, pitch: 90`)];
      for (const t of [0.25, 0.5, 0.75]) {
        const { hipJointL, hipJointR } = solvePose(interpolatePose(a, b, t)).landmarks;
        const higher = radToDeg(Math.asin((hipJointL[1] - hipJointR[1]) / 0.123));
        expect(higher, `${lean} at ${t}`).toBeCloseTo(lean * (1 - t), 3);
      }
    }
  });

  it('has the turn of the pelvis in the root', () => {
    expect(rootAt('', 'joints: { pelvis: 40 }', 0.5)).toMatchObject({ yaw: 0, pitch: 20, roll: 0 });
  });

  it('moves in a straight line', () => {
    expect(rootAt('', 'root: { position: [0.4, 0, -0.2] }', 0.25).position).toEqual([0.1, 0, -0.05]);
  });

  it('comes down from the air in a straight line of the hips', () => {
    const air = pose('air', 'figure: { grounded: false, root: { position: [0, 2, 0] } }');
    const half = interpolatePose(STANDING, air, 0.5);
    const [low, middle, high] = [STANDING, half, air].map((at) => solvePose(at).landmarks.hipCenter[1]) as [number, number, number];
    expect(half.figure.grounded).toBe(false);
    // As close as a file can say it: the place of the root has 6 decimals.
    expect(middle).toBeCloseTo((low + high) / 2, 6);
  });
});

describe('what a pose on the way says', () => {
  const FULL = `drishti: nasagra, breath: inhale, cues: [Breathe], tags: [t], family: standing, expect: [{ straight: kneeL }], contact: [toeL, toeR],
    muscles: { engaged: [quadriceps, deltoid] }, annotations: [{ type: point, at: kneeL }, { type: plumb, at: kneeL }], camera: side`;
  const [a, b] = [
    pose('a', `${FULL}, props: [{ type: mat }], figure: {}`),
    pose('b', `shows: right, drishti: nasagra, breath: exhale, contact: [toeR, toeL], camera: front, muscles: { engaged: [deltoid] },
      annotations: [{ type: point, at: kneeL }], props: [{ type: chair }], figure: { joints: { thighR: 90, shinR: 90 } }`),
  ];

  it('is what both say, seen from where the first one is seen', () => {
    const { drishti, breath, muscles, annotations, camera } = interpolatePose(a, b, 0.25);
    expect({ drishti, breath, camera }).toEqual({ drishti: 'nasagra', breath: undefined, camera: 'side' });
    expect(muscles).toEqual({ engaged: ['deltoid'], stretched: [] });
    expect(annotations).toEqual([{ type: 'point', at: 'kneeL' }]);
    expect(interpolatePose(b, { ...a, breath: 'exhale' }, 0.5).breath).toBe('exhale');
  });

  it('is a muscle on the side on which both say it', () => {
    const [from, to] = [
      pose('from', 'muscles: { engaged: [quadriceps, gluteusL, biceps], stretched: [hamstringsR] }, figure: {}'),
      pose('to', 'muscles: { engaged: [quadricepsL, gluteusR, biceps], stretched: [hamstrings] }, figure: {}'),
    ];
    for (const way of [[from, to], [to, from]] as const) {
      expect(interpolatePose(...way, 0.5).muscles).toEqual({ engaged: ['quadricepsL', 'biceps'], stretched: ['hamstringsR'] });
    }
  });

  it('is nothing about the asanas', () => {
    expect(interpolatePose(a, b, 0.25)).toMatchObject({ expect: [], cues: [], tags: [], derivedFrom: [] });
    expect(interpolatePose(a, b, 0.25)).not.toHaveProperty('family');
  });

  it('names the contacts of both that are still on the floor', () => {
    expect(interpolatePose(a, b, 0.5).contact).toEqual(['toeL']);
    expect(interpolatePose(a, a, 0.5).contact).toEqual(['toeL', 'toeR']);
  });

  it('has the props of the nearer pose', () => {
    expect([0.49, 0.5].map((t) => interpolatePose(a, b, t).props.map(({ type }) => type))).toEqual([['mat'], ['chair']]);
  });

  it('shows the side of the nearer pose that has one, and none when both sides are the same', () => {
    const other = pose('other', 'shows: left, figure: { joints: { thighL: 90, shinL: 90 } }');
    expect([0.4, 0.6].map((t) => interpolatePose(b, other, t).shows)).toEqual(['right', 'left']);
    expect(interpolatePose(a, b, 0.1).shows).toBe('right');
    expect(interpolatePose(b, other, 0.5)).not.toHaveProperty('shows');
  });

  it('shows the right side when only the way has one', () => {
    const turned = pose('turned', 'figure: { joints: { spine: { twist: 180 } } }');
    expect(interpolatePose(STANDING, turned, 0.5).shows).toBe('right');
  });
});
