import { describe, expect, test } from 'vitest';
import {
  completeSheet, expandSequence, expandSheet, isSymmetric, LANDMARK_IDS, mirrorPose, parseAuthoredPose, serializePose, solvePose,
  validatePose, type Issue, type LandmarkId, type PoseSpec, type Skeleton, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

/** In statures, as section 7 of the format says it. */
const TOLERANCE = 1e-6;

const { poses, sequences } = bundledLibrary();
const all = [...poses.values()];

const named = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`No pose "${id}" in the bundled library`);
  return pose;
};

const OTHER: Readonly<Record<string, string>> = { L: 'R', R: 'L' };

/** The mirror image by hand, apart from the engine: names swapped, `x` negated. */
const reflectionOf = ({ landmarks }: Skeleton): ReadonlyMap<LandmarkId, Vec3> =>
  new Map(LANDMARK_IDS.map((id) => {
    const [x, y, z] = landmarks[id];
    return [id.replace(/[LR]$/, (letter) => OTHER[letter] ?? letter) as LandmarkId, [-x, y, z]];
  }));

const farthest = (points: ReadonlyMap<LandmarkId, Vec3>, { landmarks }: Skeleton): number =>
  Math.max(...[...points].map(([id, [x, y, z]]) => Math.hypot(x - landmarks[id][0], y - landmarks[id][1], z - landmarks[id][2])));

const SWAPPED: Readonly<Record<string, string>> = { left: 'right', right: 'left' };

/** A landmark, a bone or a side by its name on the other side, also those of a claim; anything else as it is. */
const swapped = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(swapped);
  if (typeof value === 'object' && value !== null) return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, swapped(inner)]));
  return typeof value === 'string' ? SWAPPED[value] ?? value.replace(/(?<=[a-z])[LR]$/, (letter) => OTHER[letter] ?? letter) : value;
};

/** What was found, without the sentence. An angle of the trunk to one side has the other sign on the other side. */
const factsOf = (issue: Issue): string =>
  JSON.stringify({ ...issue, message: undefined }, (_key, value: unknown) => (typeof value === 'number' ? Number(value.toFixed(6)) + 0 : value));

/** Half a turn to the left ends where half a turn to the right does, so lint calls it by either sign: halasana, salamba-sarvangasana. */
const isHalfTurn = (degrees: number): boolean => Math.abs(Math.abs(degrees) - 180) < TOLERANCE;

const mirroredIssue = (issue: Issue): Issue => {
  const names = swapped(issue) as Issue;
  if (names.code === 'expect-false' && names.claim.twist !== undefined) {
    return { ...names, claim: { twist: -names.claim.twist }, measured: -names.measured, limit: -names.limit };
  }
  if (!('channel' in issue) || issue.side !== 'center' || issue.channel === 'flex' || isHalfTurn(issue.measured)) return names;
  return { ...names, measured: -issue.measured, limit: -issue.limit } as Issue;
};

describe('mirroring every bundled pose', () => {
  test('keeps what lint finds, with the sides swapped, and so finds no body that is impossible', () => {
    for (const pose of all) {
      const found = validatePose(mirrorPose(pose));
      expect(found.filter(({ severity, code }) => severity === 'error' && !code.startsWith('expect-')), pose.id).toEqual([]);
      expect(found.map(factsOf).sort(), pose.id).toEqual(validatePose(pose).map(mirroredIssue).map(factsOf).sort());
    }
  });

  test('twice gives the text of the file again', () => {
    for (const pose of all) {
      const text = serializePose(pose);
      expect(serializePose(mirrorPose(mirrorPose(parseAuthoredPose(text))))).toBe(text);
    }
  });

  test('solves to the reflection of the solved original', () => {
    const wrong = all.filter((pose) => farthest(reflectionOf(solvePose(pose)), solvePose(mirrorPose(pose))) > TOLERANCE);
    expect(wrong.map(({ id }) => id)).toEqual([]);
  });

  test('twice gives the same document and the same figure', () => {
    for (const pose of all) {
      const twice = mirrorPose(mirrorPose(pose));
      expect(twice).toEqual(pose);
      expect(solvePose(twice)).toEqual(solvePose(pose));
    }
  });
});

test('every step of the bundled sequences has its contacts on the floor, the mirrored ones too', () => {
  const steps = [...sequences.values()].flatMap((sequence) => expandSequence(sequence, { library: poses }));
  expect(steps.filter(({ pose, side }) => side !== 'none' && side !== pose.shows)).toEqual([]);
  expect(steps.some(({ pose }) => pose.shows !== poses.get(pose.id)?.shows)).toBe(true);
  const floating = steps.filter(({ pose }) => validatePose(pose).some(({ code }) => code === 'contact-off-ground'));
  expect(floating.map(({ pose, side }) => `${pose.id} ${side}`)).toEqual([]);
});

test('exactly the asymmetric bundled poses say which side they show', () => {
  expect(all.filter((pose) => isSymmetric(pose) === (pose.shows !== undefined)).map(({ id }) => id)).toEqual([]);
});

test('marichyasana-a with `shows: right` and `side: both` yields "R" for the authored figure', () => {
  const marichi: PoseSpec = { ...named('marichyasana-a'), shows: 'right' };
  const sheet = completeSheet({
    asanakit: 3, kind: 'sheet', id: 's', name: 'S', poses: [marichi],
    sections: [{ name: 'Seated', steps: [{ pose: 'marichyasana-a', side: 'both' }] }],
  });
  const [first, second] = expandSheet(sheet);
  expect([first?.side, first?.pose]).toEqual(['right', marichi]);
  expect([second?.side, second?.pose]).toEqual(['left', mirrorPose(marichi)]);
});
