/** Where the lines of a line figure meet: at its joints, but for the limbs that begin at the spine. */
import type { BoneId, LandmarkId } from '../core/types.js';
import { add, dist, dot, len, scale, sub, type Vec2 } from '../core/vec2.js';
import { snapView, type ViewSkeleton } from './camera.js';
import { inkWidth } from './hand.js';
import { type Style, STYLES } from './styles.js';

interface Limb {
  /** The short line from the spine out to the shoulder or the hip. */
  readonly girdle: BoneId;
  readonly upper: BoneId;
  readonly lower: BoneId;
  readonly root: LandmarkId;
  readonly middle: LandmarkId;
}

const LIMBS: readonly Limb[] = [
  { girdle: 'clavicleL', upper: 'upperArmL', lower: 'forearmL', root: 'shoulderL', middle: 'elbowL' },
  { girdle: 'clavicleR', upper: 'upperArmR', lower: 'forearmR', root: 'shoulderR', middle: 'elbowR' },
  { girdle: 'hipL', upper: 'thighL', lower: 'shinL', root: 'hipJointL', middle: 'kneeL' },
  { girdle: 'hipR', upper: 'thighR', lower: 'shinR', root: 'hipJointR', middle: 'kneeR' },
];

/** In widths of a line: a shorter one is a knob beside the spine and no line. */
const KNOB = 2;

/** In widths of a line: lifted by less, a body still lies on the line of the floor. */
const LIFTED = 0.9;

/** In degrees: a camera that is turned by less sees the floor as a line. */
const LEVEL = 1;

/** Whether the short line goes down to the floor, seen at the level of the floor: without it the shoulder or the hip on which the body lies would hang in the air. */
const isPropped = (girdle: BoneId, { bones, source, camera }: ViewSkeleton, width: number): boolean =>
  Math.max(Math.abs(camera.elevation), Math.abs(camera.roll)) < LEVEL && source.bones[girdle].end[1] < width * source.scale && bones[girdle].start[1] - bones[girdle].end[1] > LIFTED * width;

/** A limb whose line begins at the spine, and where its elbow or its knee is then. */
export interface MovedLimb extends Limb {
  readonly begins: Vec2;
  readonly bends: Vec2;
}

/** The cosine of 45 degrees. A limb that is bent by more is no straight one, and its elbow or its knee may lie on the floor. */
const BENT = Math.SQRT1_2;

/** From 1 for a limb that is straight in the picture to 0 for a bent one. */
const straightness = (upper: Vec2, lower: Vec2): number => {
  const lengths = len(upper) * len(lower);
  return lengths === 0 ? 1 : Math.max(0, (dot(upper, lower) / lengths - BENT) / (1 - BENT));
};

const moved = (limb: Limb, { bones }: ViewSkeleton): MovedLimb => {
  const [begins, root] = [bones[limb.girdle].start, bones[limb.girdle].end];
  const { start: middle, end } = bones[limb.lower];
  const [upper, lower] = [sub(middle, root), sub(end, middle)];
  const whole = len(upper) + len(lower);
  const share = whole === 0 ? 0 : len(lower) / whole;
  const [x, y] = add(middle, scale(sub(begins, root), share * straightness(upper, lower)));
  return { ...limb, begins, bends: [snapView(x), snapView(y)] };
};

/**
 * A collarbone or a hip that points at the camera is not drawn, and the arm or the leg begins at the spine. Its elbow or its knee goes along
 * by as much as it is away from the hand or the foot, which stays where it is: so a straight limb stays straight. That of a bent limb
 * stays where it is, on the floor or on the other leg. A shoulder that carries the body on the floor keeps its line. Dots on the joints show where they are, so with them the figure keeps its lines.
 */
export const movedLimbs = (skeleton: ViewSkeleton, { figure, hand, id }: Style): readonly MovedLimb[] => {
  if (figure.body !== 'line' || figure.joints === 'dots') return [];
  const width = inkWidth({ hand, width: STYLES[id].figure.strokeWidth });
  const isKnob = ({ girdle }: Limb): boolean => dist(skeleton.bones[girdle].start, skeleton.bones[girdle].end) < KNOB * width && !isPropped(girdle, skeleton, width);
  return LIMBS.filter(isKnob).map((limb) => moved(limb, skeleton));
};

/** The same figure with its joints where its lines meet, for what stands on them: marks and words. The body in space stays as it is. */
export const atDrawnJoints = (skeleton: ViewSkeleton, style: Style): ViewSkeleton => {
  const places = movedLimbs(skeleton, style).flatMap(({ root, middle, begins, bends }) => [[root, begins], [middle, bends]] as const);
  return { ...skeleton, landmarks: { ...skeleton.landmarks, ...Object.fromEntries(places) } };
};
