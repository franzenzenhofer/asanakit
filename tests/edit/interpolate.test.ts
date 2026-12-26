/** The way between bundled poses, which hold every kind of figure: upright, folded, lying, turned and upside down. */
import { describe, expect, it } from 'vitest';
import {
  BONE_IDS, contentHash, interpolatePose, isSymmetric, LANDMARK_IDS, parsePose, serializePose, solvePose, validatePose,
  type PoseSpec,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

/** In statures: about two thousandths of a millimetre on a person. */
const TOLERANCE = 1e-6;

const { poses } = bundledLibrary();
const ALL = [...poses.values()];

const named = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`No bundled pose "${id}"`);
  return pose;
};

/** Every pose, each with one that is far from it in the library. */
const PAIRS = ALL.map((a, i) => [a, ALL[(i * 7 + 31) % ALL.length] as PoseSpec] as const).filter(([a, b]) => a !== b);

/** Upright, folded, lying and standing on hands and feet, each the same on both sides, and none with a neck or a waist turned by 180 degrees. */
const SYMMETRIC = ['tadasana', 'uttanasana', 'utkatasana', 'adho-mukha-svanasana', 'dandasana', 'savasana', 'balasana', 'urdhva-dhanurasana'].map(named);

const farthest = (a: PoseSpec, b: PoseSpec): number => {
  const [from, to] = [solvePose(a).landmarks, solvePose(b).landmarks];
  return Math.max(...LANDMARK_IDS.map((id) => Math.hypot(from[id][0] - to[id][0], from[id][1] - to[id][1], from[id][2] - to[id][2])));
};

describe(`the way between ${PAIRS.length} pairs of bundled poses`, () => {
  // The two ends are the poses themselves. A step beside them shows that the way leads there.
  it('begins at the one and ends at the other', () => {
    for (const [a, b] of PAIRS) {
      const name = `${a.id} to ${b.id}`;
      expect(farthest(interpolatePose(a, b, 0), a), name).toBe(0);
      expect(farthest(interpolatePose(a, b, 1), b), name).toBe(0);
      expect(farthest(interpolatePose(a, b, 1e-9), a), name).toBeLessThan(TOLERANCE);
      expect(farthest(interpolatePose(a, b, 1 - 1e-9), b), name).toBeLessThan(TOLERANCE);
    }
  });

  it('is made of poses the format takes, whose bones keep their lengths', () => {
    for (const [a, b] of PAIRS) {
      const lengths = solvePose(a).bones;
      for (const t of [0.2, 0.5, 0.9]) {
        const pose = interpolatePose(a, b, t);
        expect(farthest(parsePose(serializePose(pose)), pose), pose.id).toBeLessThan(TOLERANCE);
        const { bones } = solvePose(pose);
        for (const id of BONE_IDS) {
          const { start, end } = bones[id];
          expect(Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]), `${pose.id} ${id}`).toBeCloseTo(lengths[id].length, 12);
        }
      }
    }
  });

  it('claims nothing false: a contact in the air, a side it has not', () => {
    const isOfAJoint = (code: string): boolean => code === 'leg-turned-out' || code.startsWith('joint-') || code.startsWith('cervical-');
    const codes = PAIRS.flatMap(([a, b]) => validatePose(interpolatePose(a, b, 0.5)).map(({ code }) => code));
    expect(codes.filter((code) => !isOfAJoint(code))).toEqual([]);
  });
});

it('keeps a body the same on both sides between two that are', () => {
  for (const a of SYMMETRIC) {
    for (const b of SYMMETRIC) expect(isSymmetric(interpolatePose(a, b, 0.4)), `${a.id} to ${b.id}`).toBe(true);
  }
});

it('finds no joint beyond its range where neither end has one', () => {
  const sound = ['uttanasana', 'ardha-uttanasana', 'phalakasana', 'adho-mukha-svanasana', 'tadasana', 'utkatasana'].map(named);
  for (const a of sound) {
    for (const b of sound) {
      const known = new Set([a, b].flatMap((pose) => validatePose(pose).map(({ code }) => code)));
      const added = [0.25, 0.5, 0.75].flatMap((t) => validatePose(interpolatePose(a, b, t))).filter(({ code }) => !known.has(code));
      expect(added.map(({ message }) => message), `${a.id} to ${b.id}`).toEqual([]);
    }
  }
});

// The formula draws the arms and feet of these with a roll that no body has, and nobody wrote it. A way that began at such a
// roll would bend knees and elbows sideways.
it.each(['virabhadrasana-b', 'sirsasana', 'vajrasana', 'apanasana'])('bends no joint of a body on the way from Downward-Facing Dog to %s', (id) => {
  const [a, b] = [named('adho-mukha-svanasana'), named(id)];
  const jointsOf = (pose: PoseSpec): string[] => validatePose(pose).filter(({ code }) => code.startsWith('joint-')).map(({ message }) => message);
  expect([a, b, ...[0.25, 0.5, 0.75].map((t) => interpolatePose(a, b, t))].flatMap(jointsOf)).toEqual([]);
});

it('gives the same content every time', async () => {
  const [a, b] = [named('tadasana'), named('virabhadrasana-b')];
  expect(await contentHash(interpolatePose(a, b, 0.3))).toBe(await contentHash(interpolatePose(a, b, 0.3)));
});
