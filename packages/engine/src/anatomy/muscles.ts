import { muscleAndSide, type MuscleEntry } from '../format/muscle-entry.js';
import type { MuscleId } from '../format/vocabulary.js';

/**
 * Where each muscle lies on the body.
 *
 * A muscle is made of pieces. Each lies along one bone: a span `t0..t1` of the bone, on the side of the body to which
 * `lateral` and `sagittal` point, and `width` wide on the skin. The place is given in the frame of the bone in the rest position (standing, arms down, palms
 * forward), so a piece turns with its bone. From where somebody looks is no question here.
 *
 * One that runs over a joint of the trunk, the neck or the hip has a piece on each side of the joint, so that it bends there with
 * the body. One that changes its width or its side on the way has several pieces on one bone.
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
 * Where the edges of each one lie is measured on a model of a human body, BodyParts3D, (c) The Database Center for Life Science
 * licensed under CC Attribution 4.0 International, and for the three muscles that it lacks (latissimus, rectus abdominis, obliques)
 * on two others. `npm run anatomy` in the repository says how far every muscle is from it, and docs/library/references.md what was
 * measured. The hip flexors lie deep in the pelvis and beside the spine. They are where one sees them from the front.
 * The latissimus ends at the armpit: its tendon on the upper arm lies deep between other muscles, and alone on the arm it would look torn off.
 *
 * Muscles overlap, as they do in the body: `layer` says which one lies on top, after the plates of Gray's Anatomy (1918) at
 * Wikimedia Commons, Gray392 and Gray409 for the side and the back of the trunk, Gray430, Gray434 and Gray438 for the thigh and the
 * calf, Gray1194 and Gray1219 for neck and trunk. Two that lie side by side, as quadriceps and hamstrings or biceps and triceps, do not
 * cover each other in the body. Of them the one that is seen less in most poses is on top, so that it is not lost at the edge of a limb.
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
  /** The shares of its way over which it gets wide where it begins and narrow where it ends. 0 where it begins on top of a joint and is round already. */
  readonly rounds: readonly [start: number, end: number];
  /** How near to the skin it lies: where two muscles overlap, the one with the greater number is over the other. */
  readonly layer: number;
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
    id: 'deltoid', label: 'Deltoid', latin: 'musculus deltoideus', region: 'upper', layer: 7, rounds: [0, 0.3], isHeldAbove: true,
    pieces: [
      { bone: 'upperArm', t0: -0.16, t1: 0.21, lateral: 0.027, sagittal: -0.004, width: 0.11 },
      { bone: 'upperArm', t0: 0.21, t1: 0.31, lateral: 0.025, sagittal: -0.004, width: 0.105 },
      { bone: 'upperArm', t0: 0.31, t1: 0.45, lateral: 0.025, sagittal: 0, width: 0.082, atEnd: { lateral: 0.024, sagittal: 0.005, width: 0.038 } },
    ],
  },
  rotatorCuff: {
    id: 'rotatorCuff', label: 'Rotator cuff', latin: 'musculi supraspinatus, infraspinatus, teres minor et subscapularis',
    region: 'upper', layer: 4, rounds: [0.3, 0.3],
    pieces: [
      { bone: 'thorax', t0: 0.18, t1: 0.55, lateral: 0.052, sagittal: -0.035, width: 0.041 },
      { bone: 'thorax', t0: 0.55, t1: 1, lateral: 0.053, sagittal: -0.023, width: 0.048 },
      { bone: 'neck', t0: 0, t1: 0.14, lateral: 0.053, sagittal: -0.009, width: 0.055 },
    ],
  },
  biceps: {
    id: 'biceps', label: 'Biceps', latin: 'musculus biceps brachii', region: 'upper', layer: 1, rounds: [0.15, 0.1],
    pieces: [
      { bone: 'upperArm', t0: 0.13, t1: 0.25, lateral: -0.014, sagittal: 0.022, width: 0.014 },
      { bone: 'upperArm', t0: 0.25, t1: 0.37, lateral: -0.014, sagittal: 0.022, width: 0.016 },
      { bone: 'upperArm', t0: 0.37, t1: 0.5, lateral: -0.008, sagittal: 0.024, width: 0.042 },
      { bone: 'upperArm', t0: 0.5, t1: 0.65, lateral: -0.004, sagittal: 0.024, width: 0.048 },
      { bone: 'upperArm', t0: 0.65, t1: 0.8, lateral: -0.003, sagittal: 0.023, width: 0.045 },
      { bone: 'upperArm', t0: 0.8, t1: 0.95, lateral: -0.001, sagittal: 0.022, width: 0.036 },
      { bone: 'upperArm', t0: 0.95, t1: 1, lateral: 0.002, sagittal: 0.021, width: 0.016, atEnd: { lateral: 0.001, sagittal: 0.021, width: 0.012 } },
    ],
  },
  triceps: {
    id: 'triceps', label: 'Triceps', latin: 'musculus triceps brachii', region: 'upper', layer: 2, rounds: [0.15, 0.12],
    pieces: [
      { bone: 'upperArm', t0: 0.1, t1: 0.25, lateral: -0.026, sagittal: -0.005, width: 0.022 },
      { bone: 'upperArm', t0: 0.25, t1: 0.33, lateral: -0.023, sagittal: -0.01, width: 0.036 },
      { bone: 'upperArm', t0: 0.33, t1: 0.42, lateral: -0.016, sagittal: -0.019, width: 0.052 },
      { bone: 'upperArm', t0: 0.42, t1: 0.52, lateral: -0.006, sagittal: -0.024, width: 0.071 },
      { bone: 'upperArm', t0: 0.52, t1: 0.7, lateral: -0.001, sagittal: -0.024, width: 0.082 },
      { bone: 'upperArm', t0: 0.7, t1: 0.88, lateral: -0.001, sagittal: -0.023, width: 0.074 },
      { bone: 'upperArm', t0: 0.88, t1: 1, lateral: -0.005, sagittal: -0.021, width: 0.064, atEnd: { lateral: -0.004, sagittal: -0.021, width: 0.053 } },
    ],
  },
  forearmFlexors: {
    id: 'forearmFlexors', label: 'Forearm flexors', latin: 'flexores antebrachii', region: 'upper', layer: 3, rounds: [0.15, 0.1],
    pieces: [
      { bone: 'forearm', t0: 0, t1: 0.12, lateral: -0.019, sagittal: 0.009, width: 0.029 },
      { bone: 'forearm', t0: 0.12, t1: 0.3, lateral: -0.019, sagittal: 0.008, width: 0.056 },
      { bone: 'forearm', t0: 0.3, t1: 0.5, lateral: -0.017, sagittal: 0.008, width: 0.057 },
      { bone: 'forearm', t0: 0.5, t1: 0.7, lateral: -0.013, sagittal: 0.012, width: 0.057 },
      { bone: 'forearm', t0: 0.7, t1: 0.85, lateral: -0.007, sagittal: 0.015, width: 0.054 },
      { bone: 'forearm', t0: 0.85, t1: 1, lateral: -0.004, sagittal: 0.014, width: 0.046, atEnd: { lateral: -0.006, sagittal: 0.013, width: 0.032 } },
    ],
  },

  pectoralis: {
    id: 'pectoralis', label: 'Chest', latin: 'musculus pectoralis major', region: 'upper', layer: 6, rounds: [0.3, 0.3],
    pieces: [
      { bone: 'thorax', t0: -0.1, t1: 0.4, lateral: 0.042, sagittal: 0.044, width: 0.059 },
      { bone: 'thorax', t0: 0.4, t1: 0.75, lateral: 0.049, sagittal: 0.033, width: 0.093 },
      { bone: 'thorax', t0: 0.75, t1: 1.12, lateral: 0.041, sagittal: 0.03, width: 0.073 },
    ],
  },
  latissimus: {
    id: 'latissimus', label: 'Lats', latin: 'musculus latissimus dorsi', region: 'upper', layer: 5, rounds: [0.3, 0.3],
    pieces: [
      { bone: 'pelvis', t0: 0.62, t1: 1, lateral: 0.047, sagittal: -0.033, width: 0.031 },
      { bone: 'spine', t0: 0, t1: 0.5, lateral: 0.045, sagittal: -0.033, width: 0.051 },
      { bone: 'spine', t0: 0.5, t1: 1, lateral: 0.055, sagittal: -0.035, width: 0.071 },
      { bone: 'thorax', t0: 0, t1: 0.3, lateral: 0.059, sagittal: -0.033, width: 0.073 },
      { bone: 'thorax', t0: 0.3, t1: 0.65, lateral: 0.064, sagittal: -0.019, width: 0.037 },
    ],
  },
  trapezius: {
    id: 'trapezius', label: 'Trapezius', latin: 'musculus trapezius', region: 'upper', layer: 6, rounds: [0.3, 0.15],
    pieces: [
      { bone: 'spine', t0: 0.45, t1: 1, lateral: 0.009, sagittal: -0.051, width: 0.024 },
      { bone: 'thorax', t0: 0, t1: 0.35, lateral: 0.013, sagittal: -0.052, width: 0.026 },
      { bone: 'thorax', t0: 0.35, t1: 0.7, lateral: 0.022, sagittal: -0.046, width: 0.044 },
      { bone: 'thorax', t0: 0.7, t1: 1, lateral: 0.027, sagittal: -0.039, width: 0.054 },
      { bone: 'neck', t0: 0, t1: 0.3, lateral: 0.037, sagittal: -0.028, width: 0.074 },
      { bone: 'neck', t0: 0.3, t1: 0.6, lateral: 0.033, sagittal: -0.023, width: 0.067 },
      { bone: 'neck', t0: 0.6, t1: 1, lateral: 0.015, sagittal: -0.027, width: 0.035 },
    ],
  },
  serratus: {
    id: 'serratus', label: 'Serratus', latin: 'musculus serratus anterior', region: 'upper', layer: 3, rounds: [0.3, 0.3],
    pieces: [
      { bone: 'spine', t0: 0.62, t1: 1, lateral: 0.077, sagittal: -0.002, width: 0.022 },
      { bone: 'thorax', t0: 0, t1: 0.48, lateral: 0.075, sagittal: 0.004, width: 0.024 },
    ],
  },
  erectorSpinae: {
    id: 'erectorSpinae', label: 'Spinal erectors', latin: 'musculus erector spinae', region: 'core', layer: 1, rounds: [0.2, 0.15],
    pieces: [
      { bone: 'pelvis', t0: 0.3, t1: 1, lateral: 0.022, sagittal: -0.042, width: 0.051 },
      { bone: 'spine', t0: 0, t1: 0.5, lateral: 0.021, sagittal: -0.043, width: 0.042 },
      { bone: 'spine', t0: 0.5, t1: 1, lateral: 0.028, sagittal: -0.048, width: 0.053 },
      { bone: 'thorax', t0: 0, t1: 0.35, lateral: 0.03, sagittal: -0.048, width: 0.048 },
      { bone: 'thorax', t0: 0.35, t1: 0.7, lateral: 0.023, sagittal: -0.046, width: 0.036 },
      { bone: 'thorax', t0: 0.7, t1: 1, lateral: 0.025, sagittal: -0.04, width: 0.03 },
      { bone: 'neck', t0: 0, t1: 0.4, lateral: 0.044, sagittal: -0.02, width: 0.026 },
      { bone: 'neck', t0: 0.4, t1: 0.85, lateral: 0.035, sagittal: -0.013, width: 0.026 },
    ],
  },
  rectusAbdominis: {
    id: 'rectusAbdominis', label: 'Abdominals', latin: 'musculus rectus abdominis', region: 'core', layer: 1, rounds: [0.3, 0.3],
    pieces: [
      { bone: 'pelvis', t0: 0, t1: 0.5, lateral: 0, sagittal: 0.048, width: 0.085 },
      { bone: 'pelvis', t0: 0.5, t1: 1, lateral: 0, sagittal: 0.044, width: 0.095 },
      { bone: 'spine', t0: 0, t1: 0.6, lateral: 0, sagittal: 0.045, width: 0.097 },
      { bone: 'spine', t0: 0.6, t1: 1.1, lateral: 0, sagittal: 0.052, width: 0.103 },
    ],
  },
  obliques: {
    id: 'obliques', label: 'Obliques', latin: 'musculi obliqui abdominis', region: 'core', layer: 2, rounds: [0.3, 0.3],
    pieces: [
      { bone: 'pelvis', t0: 0.1, t1: 0.55, lateral: 0.073, sagittal: 0.031, width: 0.045 },
      { bone: 'pelvis', t0: 0.55, t1: 1, lateral: 0.074, sagittal: 0.006, width: 0.068 },
      { bone: 'spine', t0: 0, t1: 0.5, lateral: 0.066, sagittal: 0.008, width: 0.061 },
      { bone: 'spine', t0: 0.5, t1: 0.8, lateral: 0.07, sagittal: 0.017, width: 0.066 },
      { bone: 'spine', t0: 0.8, t1: 1.1, lateral: 0.065, sagittal: 0.029, width: 0.068 },
    ],
  },

  gluteus: {
    id: 'gluteus', label: 'Glutes', latin: 'musculus gluteus maximus', region: 'lower', layer: 5, rounds: [0.15, 0.13], isOverHip: true,
    pieces: [
      { bone: 'pelvis', t0: 0.6, t1: 0, lateral: 0.039, sagittal: -0.038, width: 0.034, atEnd: { lateral: 0.07, sagittal: -0.037, width: 0.1 } },
      { bone: 'thigh', t0: 0, t1: 0.17, lateral: 0, sagittal: -0.042, width: 0.077, atEnd: { lateral: 0.003, sagittal: -0.041, width: 0.076 } },
      { bone: 'thigh', t0: 0.17, t1: 0.28, lateral: 0.003, sagittal: -0.041, width: 0.076, atEnd: { lateral: 0.02, sagittal: -0.034, width: 0.034 } },
    ],
  },
  hipFlexors: {
    id: 'hipFlexors', label: 'Hip flexors', latin: 'musculus iliopsoas', region: 'lower', layer: 0, rounds: [0.15, 0.2], isDeep: true,
    pieces: [
      { bone: 'spine', t0: 0.5, t1: 0.2, lateral: 0.014, sagittal: 0.045, width: 0.015 },
      { bone: 'spine', t0: 0.2, t1: 0, lateral: 0.016, sagittal: 0.042, width: 0.016 },
      { bone: 'pelvis', t0: 1, t1: 0.86, lateral: 0.022, sagittal: 0.041, width: 0.027 },
      { bone: 'pelvis', t0: 0.86, t1: 0.74, lateral: 0.027, sagittal: 0.04, width: 0.036 },
      { bone: 'pelvis', t0: 0.74, t1: 0.6, lateral: 0.046, sagittal: 0.035, width: 0.057 },
      { bone: 'pelvis', t0: 0.6, t1: 0.35, lateral: 0.053, sagittal: 0.035, width: 0.052 },
      { bone: 'pelvis', t0: 0.35, t1: 0.1, lateral: 0.06, sagittal: 0.037, width: 0.042 },
      { bone: 'pelvis', t0: 0.1, t1: 0, lateral: 0.06, sagittal: 0.04, width: 0.037 },
      { bone: 'thigh', t0: 0, t1: 0.09, lateral: -0.002, sagittal: 0.042, width: 0.031 },
      { bone: 'thigh', t0: 0.09, t1: 0.17, lateral: 0, sagittal: 0.041, width: 0.02, atEnd: { lateral: 0.005, sagittal: 0.039, width: 0.021 } },
    ],
  },
  quadriceps: {
    id: 'quadriceps', label: 'Quadriceps', latin: 'musculus quadriceps femoris', region: 'lower', layer: 3, rounds: [0.25, 0.1],
    pieces: [
      { bone: 'thigh', t0: -0.06, t1: 0.1, lateral: 0.039, sagittal: 0.015, width: 0.034 },
      { bone: 'thigh', t0: 0.1, t1: 0.3, lateral: 0.038, sagittal: 0.013, width: 0.054 },
      { bone: 'thigh', t0: 0.3, t1: 0.45, lateral: 0.037, sagittal: 0.011, width: 0.082 },
      { bone: 'thigh', t0: 0.45, t1: 0.7, lateral: 0.033, sagittal: 0.015, width: 0.089 },
      { bone: 'thigh', t0: 0.7, t1: 0.95, lateral: 0.023, sagittal: 0.024, width: 0.092 },
      { bone: 'thigh', t0: 0.95, t1: 1, lateral: 0.011, sagittal: 0.027, width: 0.085, atEnd: { lateral: 0.009, sagittal: 0.027, width: 0.066 } },
    ],
  },
  hamstrings: {
    id: 'hamstrings', label: 'Hamstrings', latin: 'musculi ischiocrurales', region: 'lower', layer: 4, rounds: [0.15, 0.12],
    pieces: [
      { bone: 'thigh', t0: 0.14, t1: 0.27, lateral: -0.028, sagittal: -0.028, width: 0.035 },
      { bone: 'thigh', t0: 0.27, t1: 0.4, lateral: -0.023, sagittal: -0.031, width: 0.055 },
      { bone: 'thigh', t0: 0.4, t1: 0.6, lateral: -0.013, sagittal: -0.034, width: 0.081 },
      { bone: 'thigh', t0: 0.6, t1: 0.8, lateral: -0.009, sagittal: -0.033, width: 0.085 },
      { bone: 'thigh', t0: 0.8, t1: 0.9, lateral: -0.002, sagittal: -0.032, width: 0.076 },
      { bone: 'thigh', t0: 0.9, t1: 1, lateral: -0.001, sagittal: -0.03, width: 0.075, atEnd: { lateral: -0.001, sagittal: -0.029, width: 0.078 } },
    ],
  },
  adductors: {
    id: 'adductors', label: 'Adductors', latin: 'musculi adductores', region: 'lower', layer: 2, rounds: [0.15, 0.15],
    pieces: [
      { bone: 'thigh', t0: 0, t1: 0.1, lateral: -0.029, sagittal: 0.031, width: 0.028 },
      { bone: 'thigh', t0: 0.1, t1: 0.21, lateral: -0.03, sagittal: 0.027, width: 0.059 },
      { bone: 'thigh', t0: 0.21, t1: 0.3, lateral: -0.034, sagittal: 0.02, width: 0.066 },
      { bone: 'thigh', t0: 0.3, t1: 0.38, lateral: -0.034, sagittal: 0.017, width: 0.052 },
      { bone: 'thigh', t0: 0.38, t1: 0.5, lateral: -0.034, sagittal: 0.015, width: 0.037 },
      { bone: 'thigh', t0: 0.5, t1: 0.6, lateral: -0.034, sagittal: 0.012, width: 0.021 },
      { bone: 'thigh', t0: 0.6, t1: 0.75, lateral: -0.033, sagittal: 0.008, width: 0.017 },
      { bone: 'thigh', t0: 0.75, t1: 0.9, lateral: -0.032, sagittal: 0.001, width: 0.013, atEnd: { lateral: -0.03, sagittal: -0.003, width: 0.011 } },
    ],
  },
  gastrocnemius: {
    id: 'gastrocnemius', label: 'Calves', latin: 'musculus gastrocnemius', region: 'lower', layer: 1, rounds: [0.15, 0.15],
    pieces: [
      { bone: 'shin', t0: -0.06, t1: 0.08, lateral: -0.003, sagittal: -0.029, width: 0.067 },
      { bone: 'shin', t0: 0.08, t1: 0.2, lateral: -0.004, sagittal: -0.028, width: 0.074 },
      { bone: 'shin', t0: 0.2, t1: 0.34, lateral: -0.012, sagittal: -0.024, width: 0.091 },
      { bone: 'shin', t0: 0.34, t1: 0.43, lateral: -0.018, sagittal: -0.017, width: 0.1 },
      { bone: 'shin', t0: 0.43, t1: 0.55, lateral: -0.016, sagittal: -0.019, width: 0.09 },
      { bone: 'shin', t0: 0.55, t1: 0.65, lateral: -0.011, sagittal: -0.02, width: 0.067 },
      { bone: 'shin', t0: 0.65, t1: 0.74, lateral: -0.009, sagittal: -0.02, width: 0.046, atEnd: { lateral: -0.007, sagittal: -0.02, width: 0.036 } },
    ],
  },
  tibialisAnterior: {
    id: 'tibialisAnterior', label: 'Front of shin', latin: 'musculus tibialis anterior', region: 'lower', layer: 1, rounds: [0.3, 0.3],
    pieces: [
      { bone: 'shin', t0: 0.06, t1: 0.35, lateral: 0.021, sagittal: 0.019, width: 0.021 },
      { bone: 'shin', t0: 0.35, t1: 0.72, lateral: 0.018, sagittal: 0.018, width: 0.023 },
      { bone: 'shin', t0: 0.72, t1: 1, lateral: 0.015, sagittal: 0.015, width: 0.021, atEnd: { lateral: 0.004, sagittal: 0.018, width: 0.009 } },
    ],
  },
};

/** The readable name of an entry of a pose: "Quadriceps", or "Quadriceps, left". */
export const muscleName = (entry: MuscleEntry): string => {
  const { muscle, side } = muscleAndSide(entry);
  return side === 'both' ? MUSCLES[muscle].label : `${MUSCLES[muscle].label}, ${side}`;
};
