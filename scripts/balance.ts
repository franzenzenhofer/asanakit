/**
 * Whether the weight of a figure is over what carries it: how far the middle of its mass is outside the area between all
 * parts on the floor. Feet, hands, seat, head and every other part count, each with the face it puts on the floor. A prop does not
 * count: the legs on a wall stand on nothing here. `tests/library/balance.test.ts` has the limit.
 */
import {
  bodyPieces, type BoneId, type Ellipsoid, lowestHeight, lowestPoint, type Skeleton, touchPoint, type Vec3,
} from '@franzenzenhofer/asanakit-engine';

interface Share {
  readonly bone: BoneId;
  /** Of the mass of the body, in percent. */
  readonly mass: number;
  /** Where on the bone its middle is, from its start. */
  readonly along: number;
}

/*
 * Measured on 15 women and 100 men with gamma rays: P. de Leva, "Adjustments to Zatsiorsky-Seluyanov's segment inertia parameters",
 * Journal of Biomechanics 29 (1996) 1223-1230, table 4, https://robotics.unibs.it/Antropometria/deLeva-ParametriDinamiciAntropometria.pdf.
 * Each number is the mean of the one for women and the one for men. The three parts of its trunk end at the breastbone, the lower end of
 * the breastbone, the navel and the hips: in statures they are 0.09, 0.12 and 0.09 long, and our thorax, spine and pelvis 0.08, 0.09 and 0.1.
 * Three middles are counted over, because our bones end elsewhere: the one of the head lies 0.07 below the crown, the one of
 * the hand 0.035 from the wrist, and the one of the foot at 0.42 of the sole from the heel.
 */
const limbs = (side: 'L' | 'R'): readonly Share[] => [
  { bone: `upperArm${side}`, mass: 2.63, along: 0.58 },
  { bone: `forearm${side}`, mass: 1.5, along: 0.46 },
  { bone: `hand${side}`, mass: 0.585, along: 0.63 },
  { bone: `thigh${side}`, mass: 14.47, along: 0.39 },
  { bone: `shin${side}`, mass: 4.57, along: 0.44 },
  { bone: `foot${side}`, mass: 1.33, along: 0.25 },
];
export const SHARES: readonly Share[] = [
  { bone: 'pelvis', mass: 11.82, along: 0.45 },
  { bone: 'spine', mass: 15.49, along: 0.55 },
  { bone: 'thorax', mass: 15.705, along: 0.75 },
  { bone: 'head', mass: 6.81, along: 0.47 },
  ...limbs('L'),
  ...limbs('R'),
];
const WHOLE = SHARES.reduce((sum, { mass }) => sum + mass, 0);

export const centreOfMass = ({ bones }: Skeleton): Vec3 => {
  const along = (axis: 0 | 1 | 2): number =>
    SHARES.reduce((sum, { bone, mass, along: at }) => {
      const { start, end } = bones[bone];
      return sum + mass * (start[axis] + (end[axis] - start[axis]) * at);
    }, 0) / WHOLE;
  return [along(0), along(1), along(2)];
};

/** As the tolerance of the floor in the claims of a pose. */
const ON_FLOOR = 0.02;
/** By how much flesh gives on the floor, in statures: about a centimetre and a half. What is no higher than this lies on it. */
const PRESSED = 0.01;

const UP: Vec3 = [0, 1, 0];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * How far the face that a round part puts on the floor reaches in a level direction. The part is a stretched ball, so the question is
 * asked of the ball: `reach` is how far all of it goes, `lean` how far its top is from above its middle, and below `height`, from -1 to 1, is the face.
 */
const faceReach = (part: Ellipsoid, direction: Vec3): number => {
  const middle = dot(part.centre, direction);
  const top = touchPoint([part], UP);
  const reach = dot(touchPoint([part], direction), direction) - middle;
  const lean = dot(top, direction) - middle;
  const height = Math.min(1, PRESSED / (top[1] - part.centre[1]) - 1);
  if (lean <= height * reach) return middle + reach;
  return middle + lean * height + Math.sqrt(Math.max(0, reach ** 2 - lean ** 2)) * Math.sqrt(1 - height ** 2);
};

const STEPS = 180;
const AROUND: readonly Vec3[] = Array.from({ length: STEPS }, (_, i) => [Math.cos((2 * Math.PI * i) / STEPS), 0, Math.sin((2 * Math.PI * i) / STEPS)]);

/** How far the middle of the mass is outside the area between all parts on the floor, in fractions of stature; 0 when it is over it. */
export const outsideBase = (skeleton: Skeleton): number => {
  const floor = lowestPoint(skeleton) + ON_FLOOR;
  const faces = bodyPieces(skeleton).flatMap(({ ellipsoids }) => ellipsoids).filter((one) => lowestHeight([one]) < floor);
  const mass = centreOfMass(skeleton);
  return Math.max(0, ...AROUND.map((d) => dot(mass, d) - Math.max(...faces.map((face) => faceReach(face, d)))));
};
