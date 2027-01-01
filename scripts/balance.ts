/**
 * Whether the weight of a figure is over what carries it. For information only: the shares of the parts are rounded
 * estimates, a prop that carries does not count, and a figure may be a moment of a movement.
 */
import { bodyPieces, type BoneId, lowestHeight, lowestPoint, type Skeleton, touchPoint, type Vec3 } from '@franzenzenhofer/asanakit-engine';

interface Share {
  readonly bone: BoneId;
  /** Of the weight of the body. */
  readonly weight: number;
  /** Where on the bone its middle is. */
  readonly along: number;
}

const limbs = (side: 'L' | 'R'): readonly Share[] => [
  { bone: `upperArm${side}`, weight: 0.027, along: 0.45 },
  { bone: `forearm${side}`, weight: 0.016, along: 0.43 },
  { bone: `hand${side}`, weight: 0.006, along: 0.5 },
  { bone: `thigh${side}`, weight: 0.1, along: 0.43 },
  { bone: `shin${side}`, weight: 0.047, along: 0.43 },
  { bone: `foot${side}`, weight: 0.014, along: 0.5 },
];
/** Rounded estimates, not measured. */
const SHARES: readonly Share[] = [
  { bone: 'pelvis', weight: 0.14, along: 0.5 },
  { bone: 'spine', weight: 0.14, along: 0.5 },
  { bone: 'thorax', weight: 0.22, along: 0.5 },
  { bone: 'head', weight: 0.08, along: 0.5 },
  ...limbs('L'),
  ...limbs('R'),
];
const WHOLE = SHARES.reduce((sum, { weight }) => sum + weight, 0);

const centreOfMass = ({ bones }: Skeleton): Vec3 => {
  const along = (axis: 0 | 1 | 2): number =>
    SHARES.reduce((sum, { bone, weight, along: at }) => {
      const { start, end } = bones[bone];
      return sum + weight * (start[axis] + (end[axis] - start[axis]) * at);
    }, 0) / WHOLE;
  return [along(0), along(1), along(2)];
};

/** As the tolerance of the floor in the claims of a pose. */
const ON_FLOOR = 0.02;
const DOWN: Vec3 = [0, -1, 0];
const STEPS = 180;

/** How far the centre of mass is outside the area between all points on the floor, in fractions of stature; 0 is over it. */
export const outsideBase = (skeleton: Skeleton): number => {
  const floor = lowestPoint(skeleton) + ON_FLOOR;
  const points = bodyPieces(skeleton)
    .flatMap(({ ellipsoids }) => ellipsoids)
    .filter((one) => lowestHeight([one]) < floor)
    .map((one) => touchPoint([one], DOWN));
  const mass = centreOfMass(skeleton);
  const beyond = Array.from({ length: STEPS }, (_, i) => {
    const [x, z] = [Math.cos((2 * Math.PI * i) / STEPS), Math.sin((2 * Math.PI * i) / STEPS)];
    return mass[0] * x + mass[2] * z - Math.max(...points.map((point) => point[0] * x + point[2] * z));
  });
  return Math.max(0, ...beyond);
};
