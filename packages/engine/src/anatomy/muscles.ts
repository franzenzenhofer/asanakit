import { muscleAndSide, type MuscleEntry } from '../format/muscle-entry.js';
import type { MuscleId } from '../format/vocabulary.js';

/**
 * Where each muscle lies on the body.
 *
 * A muscle is made of pieces. Each lies along one bone: a span `t0..t1` of the bone, on the side of the body to which
 * `lateral` and `sagittal` point, and `width` wide on the skin. The place is given in the frame of the bone in the rest position (standing, arms down, palms
 * forward), so a piece turns with its bone. From where somebody looks is no question here.
 *
 * Most muscles are one piece. One that runs over a joint of the trunk, the neck or the hip has a piece on each side
 * of the joint, so that it bends there with the body.
 *
 * This is illustrative, not a biomechanical model: enough to shade "which muscle is working here". Which side
 * of its bone a muscle lies on and from where to where it runs is anatomy, though, after
 * https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs
 * and the pages 11-4 and 11-6 beside it. What they leave open comes from the articles of Wikipedia:
 *
 * - https://en.wikipedia.org/wiki/Deltoid_muscle ends outside, in the middle of the upper arm
 * - https://en.wikipedia.org/wiki/Rotator_cuff lies on the shoulder blade, and one of its muscles fills most of that
 * - https://en.wikipedia.org/wiki/Pectoralis_major from the breastbone and the inner half of the collarbone
 * - https://en.wikipedia.org/wiki/Adductor_muscles_of_the_hip from the front of the pubis down the inside of the thigh
 * - https://en.wikipedia.org/wiki/Trapezius from the back of the skull to the last thoracic vertebra, widest at the shoulder blades
 * - https://en.wikipedia.org/wiki/Latissimus_dorsi_muscle from the iliac crest upward
 * - https://en.wikipedia.org/wiki/Serratus_anterior_muscle on the side of the ribs
 * - https://en.wikipedia.org/wiki/Erector_spinae_muscles from the sacrum and the iliac crest upward
 * - https://en.wikipedia.org/wiki/Rectus_abdominis_muscle from the pubic symphysis to the ribs
 * - https://en.wikipedia.org/wiki/Gluteus_maximus from the sacrum outward to the thigh
 * - https://en.wikipedia.org/wiki/Iliopsoas over the front of the pelvis, ends inside, high on the thigh
 * - https://en.wikipedia.org/wiki/Tibialis_anterior_muscle on the outside of the shin
 *
 * How wide each one is round its bone is read off views from the front, the side and the back: the plate "Anterior and Posterior
 * Views of Muscles" at the same place in OpenStax, and the plates of Gray's Anatomy (1918) at Wikimedia Commons, Gray392 and Gray409
 * for the side and the back of the trunk, Gray430, Gray434 and Gray438 for the thigh and the calf, Gray1194 and Gray1219 for the
 * skin of neck and trunk, Gray1238 to Gray1240 for that of the leg. Seen from the side, quadriceps and hamstrings meet in the
 * middle of the thigh, biceps and triceps in that of the arm, and the calf is the back half of the lower leg. Two that lie side by
 * side meet and do not overlap. The deltoid is the one that lies over others, as it does in the body.
 *
 * All measurements are fractions of stature, `t0` and `t1` fractions of the bone.
 */
export interface MuscleDef {
  readonly id: MuscleId;
  readonly label: string;
  readonly latin: string;
  readonly region: 'upper' | 'core' | 'lower';
  /** From one end of the muscle to the other: where a piece ends, the next one begins. */
  readonly pieces: readonly [MusclePiece, ...MusclePiece[]];
  /** It lies deep in the fold of a joint and never bulges out of it, so the slightest flesh in front hides it. */
  readonly isDeep?: true;
  /** It hangs on the bone above its own one: a twist of the limb takes its end along and not its beginning. */
  readonly isHeldAbove?: true;
  /** It runs from the pelvis over the seat to the thigh. The first of its pieces ends and the last begins at the hip joint. */
  readonly isOverHip?: true;
}

export interface MusclePiece {
  readonly bone: BoneBase;
  /** Where on the bone the piece begins, 0 at the start of the bone and 1 at its end. */
  readonly t0: number;
  /** Where it ends. Less than `t0` if the muscle runs against the direction of the bone. */
  readonly t1: number;
  /** Away from the middle of the body (positive) or toward it (negative). On a bone of the trunk it makes a pair. */
  readonly lateral: number;
  /** Toward the front of the body in the rest position (positive) or the back (negative). */
  readonly sagittal: number;
  /** How wide the muscle is on the skin, measured round the bone. */
  readonly width: number;
  /** The same three where the piece ends, if it lies otherwise there than where it begins. */
  readonly atEnd?: Readonly<Record<'lateral' | 'sagittal' | 'width', number>>;
}

export type BoneBase =
  | 'pelvis'
  | 'spine'
  | 'thorax'
  | 'neck'
  | 'head'
  | 'clavicle'
  | 'upperArm'
  | 'forearm'
  | 'hand'
  | 'hip'
  | 'thigh'
  | 'shin'
  | 'foot';

export const MUSCLES: Record<MuscleId, MuscleDef> = {
  deltoid: {
    id: 'deltoid', label: 'Deltoid', latin: 'musculus deltoideus', region: 'upper', isHeldAbove: true,
    pieces: [{ bone: 'upperArm', t0: -0.14, t1: 0.48, lateral: 0.014, sagittal: 0, width: 0.12, atEnd: { lateral: 0.014, sagittal: 0, width: 0.045 } }],
  },
  rotatorCuff: {
    id: 'rotatorCuff', label: 'Rotator cuff', latin: 'musculi supraspinatus, infraspinatus, teres minor et subscapularis',
    region: 'upper',
    pieces: [{ bone: 'thorax', t0: 0.2, t1: 0.92, lateral: 0.056, sagittal: -0.026, width: 0.048 }],
  },
  biceps: {
    id: 'biceps', label: 'Biceps', latin: 'musculus biceps brachii', region: 'upper',
    pieces: [{ bone: 'upperArm', t0: 0.18, t1: 0.92, lateral: 0, sagittal: 0.02, width: 0.068 }],
  },
  triceps: {
    id: 'triceps', label: 'Triceps', latin: 'musculus triceps brachii', region: 'upper',
    pieces: [{ bone: 'upperArm', t0: 0.15, t1: 0.95, lateral: 0, sagittal: -0.02, width: 0.072 }],
  },
  forearmFlexors: {
    id: 'forearmFlexors', label: 'Forearm flexors', latin: 'flexores antebrachii', region: 'upper',
    pieces: [{ bone: 'forearm', t0: 0.05, t1: 0.8, lateral: 0, sagittal: 0.012, width: 0.054 }],
  },

  pectoralis: {
    id: 'pectoralis', label: 'Chest', latin: 'musculus pectoralis major', region: 'upper',
    pieces: [{ bone: 'thorax', t0: 0.12, t1: 1, lateral: 0.039, sagittal: 0.037, width: 0.068 }],
  },
  latissimus: {
    id: 'latissimus', label: 'Lats', latin: 'musculus latissimus dorsi', region: 'upper',
    pieces: [
      { bone: 'spine', t0: -0.2, t1: 1, lateral: 0.061, sagittal: -0.023, width: 0.056 },
      { bone: 'thorax', t0: 0, t1: 0.5325, lateral: 0.067, sagittal: -0.025, width: 0.066 },
    ],
  },
  trapezius: {
    id: 'trapezius', label: 'Trapezius', latin: 'musculus trapezius', region: 'upper',
    pieces: [
      { bone: 'thorax', t0: 0, t1: 0.4, lateral: 0.008, sagittal: -0.036, width: 0.016 },
      { bone: 'thorax', t0: 0.4, t1: 1, lateral: 0.028, sagittal: -0.032, width: 0.06 },
      { bone: 'neck', t0: 0, t1: 1, lateral: 0.014, sagittal: -0.024, width: 0.036 },
    ],
  },
  serratus: {
    id: 'serratus', label: 'Serratus', latin: 'musculus serratus anterior', region: 'upper',
    pieces: [{ bone: 'thorax', t0: -0.1687, t1: 0.3625, lateral: 0.07, sagittal: 0.015, width: 0.037 }],
  },
  erectorSpinae: {
    id: 'erectorSpinae', label: 'Spinal erectors', latin: 'musculus erector spinae', region: 'core',
    pieces: [
      { bone: 'pelvis', t0: 0.35, t1: 1, lateral: 0.012, sagittal: -0.026, width: 0.03 },
      { bone: 'spine', t0: 0, t1: 1, lateral: 0.012, sagittal: -0.026, width: 0.03 },
      { bone: 'thorax', t0: 0, t1: 0.745, lateral: 0.012, sagittal: -0.026, width: 0.03 },
    ],
  },
  rectusAbdominis: {
    id: 'rectusAbdominis', label: 'Abdominals', latin: 'musculus rectus abdominis', region: 'core',
    pieces: [
      { bone: 'pelvis', t0: 0.28, t1: 1, lateral: 0, sagittal: 0.03, width: 0.06 },
      { bone: 'spine', t0: 0, t1: 1.0578, lateral: 0, sagittal: 0.03, width: 0.06 },
    ],
  },
  obliques: {
    id: 'obliques', label: 'Obliques', latin: 'musculi obliqui abdominis', region: 'core',
    pieces: [{ bone: 'spine', t0: 0.0944, t1: 0.9444, lateral: 0.05, sagittal: 0.02, width: 0.056 }],
  },

  gluteus: {
    id: 'gluteus', label: 'Glutes', latin: 'musculus gluteus maximus', region: 'lower', isOverHip: true,
    pieces: [
      { bone: 'pelvis', t0: 0.62, t1: 0, lateral: 0.05, sagittal: -0.035, width: 0.09, atEnd: { lateral: 0.08, sagittal: -0.032, width: 0.096 } },
      { bone: 'thigh', t0: 0, t1: 0.2, lateral: 0.012, sagittal: -0.03, width: 0.1, atEnd: { lateral: 0.024, sagittal: -0.026, width: 0.07 } },
    ],
  },
  hipFlexors: {
    id: 'hipFlexors', label: 'Hip flexors', latin: 'musculus iliopsoas', region: 'lower', isDeep: true,
    pieces: [
      { bone: 'pelvis', t0: 0.55, t1: 0, lateral: 0.06, sagittal: 0.03, width: 0.045 },
      { bone: 'thigh', t0: -0.03, t1: 0.14, lateral: -0.005, sagittal: 0.032, width: 0.045 },
    ],
  },
  quadriceps: {
    id: 'quadriceps', label: 'Quadriceps', latin: 'musculus quadriceps femoris', region: 'lower',
    pieces: [{ bone: 'thigh', t0: 0.14, t1: 0.96, lateral: 0.012, sagittal: 0.02, width: 0.072, atEnd: { lateral: -0.002, sagittal: 0.024, width: 0.097 } }],
  },
  hamstrings: {
    id: 'hamstrings', label: 'Hamstrings', latin: 'musculi ischiocrurales', region: 'lower',
    pieces: [{ bone: 'thigh', t0: 0.16, t1: 0.94, lateral: 0.004, sagittal: -0.026, width: 0.086 }],
  },
  adductors: {
    id: 'adductors', label: 'Adductors', latin: 'musculi adductores', region: 'lower',
    pieces: [{ bone: 'thigh', t0: 0.04, t1: 0.6, lateral: -0.025, sagittal: 0.006, width: 0.052, atEnd: { lateral: -0.025, sagittal: 0.004, width: 0.046 } }],
  },
  gastrocnemius: {
    id: 'gastrocnemius', label: 'Calves', latin: 'musculus gastrocnemius', region: 'lower',
    pieces: [{ bone: 'shin', t0: 0.04, t1: 0.62, lateral: 0, sagittal: -0.024, width: 0.07 }],
  },
  tibialisAnterior: {
    id: 'tibialisAnterior', label: 'Front of shin', latin: 'musculus tibialis anterior', region: 'lower',
    pieces: [{ bone: 'shin', t0: 0.06, t1: 0.72, lateral: 0.01, sagittal: 0.016, width: 0.04 }],
  },
};

/** The readable name of an entry of a pose: "Quadriceps", or "Quadriceps, left". */
export const muscleName = (entry: MuscleEntry): string => {
  const { muscle, side } = muscleAndSide(entry);
  return side === 'both' ? MUSCLES[muscle].label : `${MUSCLES[muscle].label}, ${side}`;
};
