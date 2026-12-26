import { describe, expect, it } from 'vitest';
import {
  BONE_IDS, completePose, dragLandmark, lowestPoint, mirrorPose, parseAuthoredPose, serializePose, solvePose, validatePose,
  type DragLandmark, type LandmarkId, type PoseSpecInput, type Skeleton, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const { poses } = bundledLibrary();

const poseOf = (id: string): PoseSpecInput => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`There is no bundled pose ${id}`);
  return pose;
};

const solved = (pose: PoseSpecInput): Skeleton => solvePose(completePose(pose));
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The planted parts may move by one percent of the figure height, which is 1 for every bundled pose. */
const STAYS = 0.01;

/** What lint finds wrong, without the numbers in it. Which side a pose shows is for its author to say, not for a pull. */
const findingsOf = (pose: PoseSpecInput): readonly string[] =>
  validatePose(completePose(pose)).filter(({ code }) => code !== 'side-missing')
    .map((issue) => ['code', 'bone', 'channel', 'landmark', 'index'].map((key) => (issue as unknown as Record<string, unknown>)[key]).join(' '));

/** Numbers that look random and are the same in every run. */
const randomFrom = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
};

const directionFrom = (random: () => number): Vec3 => {
  const [up, around] = [random() * 2 - 1, random() * 2 * Math.PI];
  const level = Math.sqrt(1 - up ** 2);
  return [level * Math.cos(around), up, level * Math.sin(around)];
};

/** The largest angle, in degrees, by which any bone points elsewhere. */
const largestTurn = (before: Skeleton, after: Skeleton): number => Math.max(...BONE_IDS.map((id) => {
  const [a, b] = [before.bones[id], after.bones[id]];
  const cosine = [0, 1, 2].reduce((sum, i) =>
    sum + ((a.end[i] as number) - (a.start[i] as number)) * ((b.end[i] as number) - (b.start[i] as number)), 0) / (a.length * b.length);
  return Math.acos(Math.min(1, cosine)) * 180 / Math.PI;
}));

/** The two codes of a claim that is not true. A pull may change what the asana asks for, and lint then says so. */
const isClaim = (finding: string): boolean => finding.startsWith('expect-false') || finding.startsWith('expect-order');

/** What is pulled, and what whoever pulls it takes off the floor on purpose. */
const RELEASED: Readonly<Partial<Record<DragLandmark, readonly LandmarkId[]>>> = {
  wristL: ['wristL', 'handTipL'],
  handTipR: ['wristR', 'handTipR'],
  elbowL: ['elbowL'],
  ankleL: ['ankleL', 'toeL'],
  toeR: ['ankleR', 'toeR'],
  kneeR: ['kneeR'],
  hipCenter: [],
  headTop: ['headTop', 'headCenter'],
};
const LANDMARKS = Object.keys(RELEASED) as DragLandmark[];

// Its front thigh is level: from there a body has some 5 percent left before the back ankle and the claim of the thigh end it.
describe('lowering the hips of virabhadrasana-b by 5 percent', () => {
  const pose = poseOf('virabhadrasana-b');
  const before = solved(pose);
  const target = plus(before.landmarks.hipCenter, [0, -0.05, 0]);
  let next = pose;
  for (let call = 0; call < 10; call += 1) next = dragLandmark(next, 'hipCenter', target);
  const after = solved(next);

  it('gets there, with both feet in their place', () => {
    expect(distance(after.landmarks.hipCenter, target)).toBeLessThan(0.002);
    for (const foot of ['ankleL', 'toeL', 'ankleR', 'toeR'] as const) {
      expect(distance(after.landmarks[foot], before.landmarks[foot]), foot).toBeLessThan(STAYS);
    }
  });

  it('leaves a body that is possible, and says that the back leg is no longer straight as the asana claims', () => {
    expect(validatePose(completePose(pose))).toEqual([]);
    expect(validatePose(completePose(next))).toMatchObject([{ code: 'expect-false', claim: { straight: 'kneeL' } }]);
  });

  it('can be written and read', () => {
    expect(solved(parseAuthoredPose(serializePose(next), 'dragged.pose.yaml'))).toEqual(after);
  });
});

// The back ankle is at the end of its range from the start: the shin leans further over a foot that stays, so its sole has to tip.
describe('lowering the hips of virabhadrasana-b by 10 percent, as a finger does it', () => {
  const pose = poseOf('virabhadrasana-b');
  const before = solved(pose);

  it.each([5, 10, 20, 40, 80, 200])('gets there in %i steps, with both feet in their place and a body that is possible', (steps) => {
    let next = pose;
    const at = (step: number): Vec3 => plus(before.landmarks.hipCenter, [0, (-0.1 * step) / steps, 0]);
    for (let step = 1; step <= steps; step += 1) next = dragLandmark(next, 'hipCenter', at(step), { start: pose });
    for (let call = 0; call < 10; call += 1) next = dragLandmark(next, 'hipCenter', at(steps), { start: pose });
    const after = solved(next);
    expect(distance(after.landmarks.hipCenter, at(steps))).toBeLessThan(0.005);
    for (const foot of ['ankleL', 'toeL', 'ankleR', 'toeR'] as const) {
      expect(distance(after.landmarks[foot], before.landmarks[foot]), foot).toBeLessThan(STAYS);
    }
    expect(findingsOf(next).filter((finding) => !isClaim(finding))).toEqual([]);
  });
});

// A place on the floor has whole degrees on both sides of it, and the nearest of them can all be a hair below the floor.
describe('a foot of virabhadrasana-b that is lifted by a finger', () => {
  const pose = poseOf('virabhadrasana-b');

  /** A bent leg a little above the floor, as a pull straight down left it. */
  const above: PoseSpecInput = {
    ...pose,
    contact: ['toeL'],
    figure: {
      ...pose.figure,
      aim: {
        ...pose.figure?.aim,
        thighR: { azimuth: -83, elevation: 7 }, shinR: { azimuth: -179, elevation: -82, twist: 83 }, footR: { azimuth: -87, elevation: -14, twist: -12 },
      },
    },
  };

  it.each([0.02, 0.01, 0, -0.1])('goes straight down to a target at %f', (height) => {
    const [x, , z] = solved(above).landmarks.toeR;
    let next = above;
    for (let call = 0; call < 10; call += 1) next = dragLandmark(next, 'toeR', [x, height, z]);
    expect(distance(solved(next).landmarks.toeR, [x, Math.max(0, height), z])).toBeLessThan(0.005);
  });
});

// Its hands are bent back at the wrist nearly as far as they go. Bent to the palm instead, no wrist gets that far.
describe('the left wrist of urdhva-mukha-svanasana', () => {
  it.each<Vec3>([[-0.3191, 0.9456, -0.0635], [0.7017, -0.3511, -0.6199], [0.0618, -0.7301, -0.6805]])(
    'pulled ten times by 0.01 along %f, %f, %f raises no finding', (x, y, z) => {
      let pose = poseOf('urdhva-mukha-svanasana');
      expect(findingsOf(pose)).toEqual([]);
      let finger = solved(pose).landmarks.wristL;
      for (let step = 0; step < 10; step += 1) {
        finger = plus(finger, [x * 0.01, y * 0.01, z * 0.01]);
        pose = dragLandmark(pose, 'wristL', finger);
        expect(findingsOf(pose).filter((finding) => finding.startsWith('joint-')), `step ${step}`).toEqual([]);
      }
    });
});

// Its arms are nearly straight and given by joint angles. A pull writes directions, and a twist that comes out as 0 is not written.
it('the right elbow of siddhasana, pulled ten times by 0.01 to the front and out, raises no finding', () => {
  let pose = poseOf('siddhasana');
  let finger = solved(pose).landmarks.elbowR;
  for (let step = 0; step < 10; step += 1) {
    finger = plus(finger, [-0.00715, -0.000574, 0.006968]);
    pose = dragLandmark(pose, 'elbowR', finger);
    expect(findingsOf(pose).filter((finding) => finding.startsWith('joint-')), `step ${step}`).toEqual([]);
  }
});

/** A number for each name, always the same one. */
const seedOf = (name: string): number => [...name].reduce((seed, letter) => (seed * 31 + letter.charCodeAt(0)) >>> 0, 19);

interface Walk {
  readonly id: string;
  readonly landmark: DragLandmark;
  readonly way: Vec3;
}

/**
 * Two landmarks of every bundled pose, each pulled one way. Both hang on the id of the pose and on nothing else, so a new pose adds
 * its own two walks and changes no other.
 */
const WALKS: readonly Walk[] = [...poses.keys()].flatMap((id) => {
  const random = randomFrom(seedOf(id));
  const first = Math.floor(random() * LANDMARKS.length);
  return [first, first + LANDMARKS.length / 2].map((i) =>
    ({ id, landmark: LANDMARKS[i % LANDMARKS.length] as DragLandmark, way: directionFrom(random) }));
});

describe('ten small drags of two landmarks of every bundled pose', () => {
  it('are more than 1,000 drags, and enough of every landmark', () => {
    expect(WALKS.length * 10).toBeGreaterThan(1000);
    for (const landmark of LANDMARKS) expect(WALKS.filter((walk) => walk.landmark === landmark).length, landmark).toBeGreaterThan(12);
  });

  it('never turn a bone by more than 15 degrees, or raise a finding', () => {
    let moved = 0;
    for (const { id, landmark, way: [x, y, z] } of WALKS) {
      const start = poseOf(id);
      const known = findingsOf(start);
      let pose = start;
      let finger = solved(start).landmarks[landmark];
      for (let step = 0; step < 10; step += 1) {
        finger = plus(finger, [x * 0.01, y * 0.01, z * 0.01]);
        const next = dragLandmark(pose, landmark, finger);
        if (next !== pose) moved += 1;
        expect(largestTurn(solved(pose), solved(next)), `${id} ${landmark}`).toBeLessThanOrEqual(15);
        pose = next;
      }
      const released = (RELEASED[landmark] ?? []).map((part) => `contact-off-ground   ${part} `);
      const raised = findingsOf(pose).filter((finding) => !known.includes(finding) && !released.includes(finding) && !isClaim(finding));
      expect(raised, `${id} ${landmark}`).toEqual([]);
    }
    expect(moved).toBeGreaterThan(WALKS.length * 3);
  });
});

/** Pulled so far that the ranges, the floor and the length of every limb have to stop it. */
describe('pulled as far as it goes, every bundled pose', () => {
  const FAR: readonly Vec3[] = [[0.4, 0.3, 0.2], [-0.2, -0.5, 0.4]];

  it.each(['hipCenter', 'kneeR'] as const)('keeps its other planted parts when %s is pulled', (landmark) => {
    for (const pose of poses.values()) {
      const before = solved(pose);
      const planted = pose.contact.filter((id: LandmarkId) => id !== landmark);
      for (const way of FAR) {
        const after = solved(dragLandmark(pose, landmark, plus(before.landmarks[landmark], way), { maxTurn: 180, planted }));
        // A knee that comes down onto the mat under a lying back is lower than every joint of it: the numbers rise, the back stays.
        const raised: Vec3 = [0, Math.max(0, lowestPoint(after) - lowestPoint(before)), 0];
        for (const id of planted) expect(distance(after.landmarks[id], plus(before.landmarks[id], raised)), `${pose.id} ${id}`).toBeLessThanOrEqual(STAYS + 1e-9);
      }
    }
  });

  it('keeps every symmetric pose symmetric when both sides are pulled', () => {
    const symmetric = [...poses.values()].filter((pose) => {
      const [a, b] = [solved(pose), solved(mirrorPose(pose))];
      return Object.entries(a.landmarks).every(([id, point]) => distance(point, b.landmarks[id as LandmarkId]) < 1e-9);
    });
    expect(symmetric.length).toBeGreaterThan(20);
    for (const pose of symmetric) {
      for (const landmark of ['wristL', 'kneeL'] as const) {
        const next = dragLandmark(pose, landmark, plus(solved(pose).landmarks[landmark], [0.05, 0.05, 0.05]), { bothSides: true });
        const [a, b] = [solved(next), solved(mirrorPose(next))];
        for (const id of ['wristL', 'elbowL', 'kneeL', 'ankleL'] as const) expect(distance(a.landmarks[id], b.landmarks[id]), `${pose.id} ${id}`).toBeLessThan(1e-9);
      }
    }
  });
});
