import { describe, expect, it } from 'vitest';
import type { LandmarkId } from '../core/types.js';
import { add3, len3, sub3, type Vec3 } from '../core/vec3.js';
import { completePose, mirrorPose, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { blankPose } from './blank.js';
import { dragLandmark, type DragLandmark, type DragOptions } from './drag.js';
import { issuesOf, type PoseFix } from './fix.js';
import { reachContact } from './reach-contact.js';

const FEET: readonly LandmarkId[] = ['ankleL', 'toeL', 'ankleR', 'toeR'];

const at = (pose: PoseSpecInput, landmark: LandmarkId): Vec3 => solvePose(completePose(pose)).landmarks[landmark];
const distance = (a: Vec3, b: Vec3): number => len3(sub3(a, b));

const pulled = (pose: PoseSpecInput, landmark: DragLandmark, way: Vec3, options: DragOptions = {}): PoseSpecInput =>
  dragLandmark(pose, landmark, add3(at(pose, landmark), way), { maxTurn: 180, ...options });

/** The repaired pose, or the reason in the message of a failing test. */
const repaired = (fix: PoseFix): PoseSpecInput => {
  if (!fix.fixed) throw new Error(`not fixed: ${fix.reason} ${fix.raised.map(({ message }) => message).join(' ')}`);
  return fix.pose;
};

const faults = (pose: PoseSpecInput): readonly string[] => issuesOf(pose).map((issue) =>
  [issue.code, 'bone' in issue ? issue.bone : '', 'landmark' in issue ? issue.landmark : ''].join(' ').trim());

/** Standing on both feet, with a side to show, so that lint has nothing to say about one foot in the air but the foot. */
const standing = (): PoseSpecInput => ({ ...blankPose(), contact: [...FEET], shows: 'left' });

/** On bent knees, which leaves the legs room to step, with the left foot forward and off the floor. */
const footUp = (): PoseSpecInput => pulled(pulled(standing(), 'hipCenter', [0, -0.06, 0]), 'ankleL', [0, 0.12, 0.12]);

/** What whole degrees may lift or lower the figure by, in statures: less than a fifth of a millimetre on a person. */
const ROUNDING = 1e-4;

describe('reachContact', () => {
  it.each(['ankleL', 'toeL'] as const)('puts the %s down, and nothing else moves', (landmark) => {
    const pose = footUp();
    expect(faults(pose)).toContain(`contact-off-ground  ${landmark}`);
    const next = repaired(reachContact(pose, landmark));
    expect(faults(next)).not.toContain(`contact-off-ground  ${landmark}`);
    for (const still of ['hipCenter', 'headTop', 'ankleR', 'toeR', 'wristL', 'kneeR'] as const) {
      expect(distance(at(next, still), at(pose, still)), still).toBeLessThan(ROUNDING);
    }
  });

  it('goes the shortest way: straight down where the leg is long enough', () => {
    const pose = pulled(footUp(), 'ankleL', [0, -0.02, -0.1]);
    const [from, to] = [at(pose, 'toeL'), at(repaired(reachContact(pose, 'toeL')), 'toeL')];
    expect(Math.hypot(to[0] - from[0], to[2] - from[2])).toBeLessThan(0.0025);
    expect(to[1]).toBeLessThan(0.0025);
  });

  it('comes to rest: a second call finds no fault', () => {
    const next = repaired(reachContact(footUp(), 'toeL'));
    expect(reachContact(next, 'toeL')).toEqual({ fixed: false, reason: 'no-fault', raised: [] });
  });

  it('puts both feet of a symmetric figure down, so it stays symmetric', () => {
    // On the back, with both legs up.
    const lying: PoseSpecInput = { ...blankPose(), figure: { root: { pitch: -90 }, joints: { thighL: 60, thighR: 60 } }, contact: ['ankleL', 'ankleR'] };
    expect(faults(lying)).toEqual(['contact-off-ground  ankleL', 'contact-off-ground  ankleR']);
    const next = repaired(reachContact(lying, 'ankleL'));
    expect(faults(next)).toEqual([]);
    expect(distance(at(next, 'ankleL'), at(mirrorPose(next), 'ankleL'))).toBeLessThan(1e-9);
  });

  it('puts a hand beside a body on its back onto the floor under the back, which is lower than all joints', () => {
    const lying: PoseSpecInput = { ...blankPose(), figure: { root: { pitch: -90 }, joints: { upperArmL: 30 } }, contact: ['hipCenter', 'handTipL'], shows: 'left' };
    const next = repaired(reachContact(lying, 'handTipL'));
    expect(faults(next)).toEqual([]);
    const lifted = pulled(next, 'handTipL', [0, 0.2, 0]);
    expect(at(lifted, 'handTipL')[1], 'the hand comes up again and does not hold the body').toBeGreaterThan(0.1);
  });

  it('goes outward first where the point straight below will not do, on both sides and whichever way the figure faces', () => {
    // On bent knees with the left foot straight up, and with feet that claim to be farther apart than they are when it goes straight down.
    const lifted = pulled(pulled(standing(), 'hipCenter', [0, -0.12, 0]), 'ankleL', [0, 0.06, 0]);
    const claiming: PoseSpecInput = { ...lifted, expect: [{ apart: ['ankleL', 'ankleR'], atLeast: 0.175 }] };
    const outward = (pose: PoseSpecInput, foot: 'toeL' | 'toeR'): number => at(repaired(reachContact(pose, foot)), foot)[0] - at(pose, foot)[0];
    const facingBack = { ...claiming, figure: { ...claiming.figure, root: { ...claiming.figure?.root, yaw: 180 } } };
    const left = outward(claiming, 'toeL');
    expect(left).toBeGreaterThan(0.03);
    expect(outward(mirrorPose(claiming), 'toeR')).toBeCloseTo(-left, 9);
    expect(outward(facingBack, 'toeL')).toBeCloseTo(-left, 9);
  });

  it('says that a standing figure does not reach the floor with a hand', () => {
    const pose: PoseSpecInput = { ...standing(), contact: ['handTipL'] };
    expect(reachContact(pose, 'handTipL')).toEqual({ fixed: false, reason: 'out-of-reach', raised: [] });
  });

  it('says that a knee is neither hand nor foot', () => {
    const pose: PoseSpecInput = { ...standing(), contact: ['kneeL'] };
    expect(reachContact(pose, 'kneeL')).toEqual({ fixed: false, reason: 'not-hand-or-foot', raised: [] });
  });

  it('refuses to make a figure alike on both sides that says it shows one', () => {
    const pose = pulled(standing(), 'ankleL', [0, 0.12, 0.15]);
    const fix = reachContact(pose, 'ankleL');
    expect(fix).toMatchObject({ fixed: false, reason: 'new-fault', raised: [{ code: 'side-needless' }] });
  });

  it('finds no fault in a point that nobody said is on the floor', () => {
    expect(reachContact({ ...standing(), contact: [] }, 'handTipL')).toMatchObject({ reason: 'no-fault' });
  });

  it('does it for a figure that hangs in the air by its own height', () => {
    const pose = footUp();
    const floating: PoseSpecInput = { ...pose, figure: { ...pose.figure, grounded: false, root: { position: [0, 0.7, 0] } } };
    const next = repaired(reachContact(floating, 'toeL'));
    expect(faults(next)).not.toContain('contact-off-ground  toeL');
    expect(at(next, 'hipCenter')).toEqual(at(floating, 'hipCenter'));
  });

  it('refuses a variation', () => {
    const variation = { ...footUp(), extends: { id: 'tadasana' } } as PoseSpecInput;
    expect(() => reachContact(variation, 'toeL')).toThrow('is a variation, and a fix needs a whole pose');
  });
});
