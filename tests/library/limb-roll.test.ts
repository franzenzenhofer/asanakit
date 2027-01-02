import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type BoneId, type Skeleton, solvePose, type Vec3 } from '@franzenzenhofer/asanakit-engine';

/** Degrees. A knee turned out is within it; a thigh lying on its side is not. */
const LIMIT = 45;
/** Degrees of bend from which a knee says which way it points. */
const BENT = 12;

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const degrees = (cos: number): number => (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;

const directionOf = ({ bones }: Skeleton, id: BoneId): Vec3 => {
  const { start, end, length } = bones[id];
  return [(end[0] - start[0]) / length, (end[1] - start[1]) / length, (end[2] - start[2]) / length];
};

/** Where the left edge of a bone faces: the first axis of the same matrix. */
const leftOf = ({ bones }: Skeleton, id: BoneId): Vec3 => {
  const [x, y, z, w] = bones[id].orientation;
  return [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)];
};

/** Where the front of a limb faces: the third axis of the matrix that its orientation stands for. */
const frontOf = ({ bones }: Skeleton, id: BoneId): Vec3 => {
  const [x, y, z, w] = bones[id].orientation;
  return [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
};

/** How far the front of a bent thigh is turned from the way its knee points; 0 for a leg that is nearly straight. */
const turnedFromKnee = (skeleton: Skeleton, side: 'L' | 'R'): number => {
  const [thigh, shin] = [directionOf(skeleton, `thigh${side}`), directionOf(skeleton, `shin${side}`)];
  const bend = dot(thigh, shin);
  if (degrees(bend) < BENT) return 0;
  // The knee points away from the shin, at right angles to the thigh.
  const knee: Vec3 = [thigh[0] * bend - shin[0], thigh[1] * bend - shin[1], thigh[2] * bend - shin[2]];
  return degrees(dot(frontOf(skeleton, `thigh${side}`), knee) / Math.hypot(...knee));
};

test('the front of every bent thigh faces the way the knee points, or the muscles would sit on the wrong side', () => {
  const wrong = [...bundledLibrary().poses.values()].flatMap((pose) => {
    const skeleton = solvePose(pose);
    return (['L', 'R'] as const)
      .map((side) => ({ thigh: `${pose.id} ${side}`, off: Math.round(turnedFromKnee(skeleton, side)) }))
      .filter(({ off }) => off > LIMIT);
  });
  expect(wrong).toEqual([]);
});

/**
 * How far a leg is turned about itself against the pelvis. Bending the hip leaves the left edge of the thigh where it is, so
 * the edge tells it for a straight leg too. 0 where the leg points sideways out of the hip: there it says nothing.
 */
const turnedInHip = (skeleton: Skeleton, side: 'L' | 'R'): number => {
  const [thigh, left] = [directionOf(skeleton, `thigh${side}`), leftOf(skeleton, 'pelvis')];
  const along = dot(left, thigh);
  const across: Vec3 = [left[0] - thigh[0] * along, left[1] - thigh[1] * along, left[2] - thigh[2] * along];
  return Math.hypot(...across) < 0.3 ? 0 : degrees(dot(leftOf(skeleton, `thigh${side}`), across) / Math.hypot(...across));
};

/** More than any hip turns, but for a Lotus: the leg or the pelvis is on back to front. */
const BACK_TO_FRONT = 100;

/**
 * Not back to front: a leg in Lotus turns out 105 degrees, and so does one whose foot stands on its toes beside the knee on the
 * floor. Lint warns of them, and docs/roadmap/E6-lint-findings.md has the reasons.
 */
const TURNED_OUT_FAR = [
  'padmasana L', 'matsyasana R', 'ardha-baddha-padma-paschimottanasana R',
  'janu-sirsasana-c R',
  'baddha-padmasana L', 'yoga-mudra L', 'utpluthih L', 'urdhva-padmasana L', 'pindasana L', 'parvatasana L', 'supta-vajrasana L', 'karandavasana L', 'karandavasana R', 'vatayanasana R',
  'sanmukhi-mudra L', 'simhasana-ii L', 'simhasana-ii R', 'parsva-urdhva-padmasana-in-sarvangasana L', 'parsva-urdhva-padmasana-in-sarvangasana R', 'uttana-padma-mayurasana L',
  'goraksasana L', 'goraksasana R', 'urdhva-padmasana-in-sirsasana L', 'urdhva-padmasana-in-sirsasana R',
];

test('no leg is on back to front', () => {
  const wrong = [...bundledLibrary().poses.values()].flatMap((pose) =>
    (['L', 'R'] as const).filter((side) => turnedInHip(solvePose(pose), side) > BACK_TO_FRONT).map((side) => `${pose.id} ${side}`));
  expect(wrong.sort()).toEqual([...TURNED_OUT_FAR].sort());
});
