import type { MuscleId } from '../format/vocabulary.js';

/**
 * Where each muscle lies on the body.
 *
 * A muscle is a belly laid along the bone it acts on: a span `t0..t1` of the bone, moved off it and `width`
 * thick. The place is given in the frame of the bone in the rest position (standing, arms down, palms
 * forward), so a belly turns with its bone. From where somebody looks is no question here.
 *
 * This is illustrative, not a biomechanical model: enough to shade "which muscle is working here". Which side
 * of its bone a muscle lies on is anatomy, though, after
 * https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs
 * and the pages 11-4 and 11-6 beside it. What they leave open comes from the articles of Wikipedia on the deltoid (it ends
 * outside, in the middle of the upper arm), the iliopsoas (it ends inside, high on the thigh), the tibialis anterior
 * (outside of the shin) and the erector spinae.
 *
 * All measurements are fractions of stature, `t0` and `t1` fractions of the bone.
 */
export interface MuscleDef {
  readonly id: MuscleId;
  readonly label: string;
  readonly latin: string;
  readonly region: 'upper' | 'core' | 'lower';
  readonly bone: BoneBase;
  readonly t0: number;
  readonly t1: number;
  /** Away from the middle of the body (positive) or toward it (negative). On a bone of the trunk it makes a pair. */
  readonly lateral: number;
  /** Toward the front of the body in the rest position (positive) or the back (negative). */
  readonly sagittal: number;
  readonly width: number;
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
  deltoid: { id: 'deltoid', label: 'Deltoid', latin: 'musculus deltoideus', region: 'upper', bone: 'upperArm', t0: -0.08, t1: 0.46, lateral: 0.014, sagittal: 0, width: 0.058 },
  rotatorCuff: { id: 'rotatorCuff', label: 'Rotator cuff', latin: 'musculi rotatores', region: 'upper', bone: 'upperArm', t0: -0.05, t1: 0.12, lateral: 0, sagittal: -0.012, width: 0.04 },
  biceps: { id: 'biceps', label: 'Biceps', latin: 'musculus biceps brachii', region: 'upper', bone: 'upperArm', t0: 0.18, t1: 0.92, lateral: 0, sagittal: 0.02, width: 0.04 },
  triceps: { id: 'triceps', label: 'Triceps', latin: 'musculus triceps brachii', region: 'upper', bone: 'upperArm', t0: 0.15, t1: 0.95, lateral: 0, sagittal: -0.02, width: 0.04 },
  forearmFlexors: { id: 'forearmFlexors', label: 'Forearm flexors', latin: 'flexores antebrachii', region: 'upper', bone: 'forearm', t0: 0.05, t1: 0.8, lateral: 0, sagittal: 0.012, width: 0.034 },

  pectoralis: { id: 'pectoralis', label: 'Chest', latin: 'musculus pectoralis major', region: 'upper', bone: 'thorax', t0: 0.0438, t1: 0.83, lateral: 0.05, sagittal: 0.032, width: 0.062 },
  latissimus: { id: 'latissimus', label: 'Lats', latin: 'musculus latissimus dorsi', region: 'upper', bone: 'thorax', t0: -0.445, t1: 0.5325, lateral: 0.062, sagittal: -0.04, width: 0.05 },
  trapezius: { id: 'trapezius', label: 'Trapezius', latin: 'musculus trapezius', region: 'upper', bone: 'thorax', t0: 0.575, t1: 1.085, lateral: 0.032, sagittal: -0.03, width: 0.05 },
  serratus: { id: 'serratus', label: 'Serratus', latin: 'musculus serratus anterior', region: 'upper', bone: 'thorax', t0: -0.1687, t1: 0.3625, lateral: 0.056, sagittal: 0.01, width: 0.03 },
  erectorSpinae: { id: 'erectorSpinae', label: 'Spinal erectors', latin: 'musculi erectores spinae', region: 'core', bone: 'spine', t0: 0.0378, t1: 1.6622, lateral: 0.016, sagittal: -0.026, width: 0.026 },
  rectusAbdominis: { id: 'rectusAbdominis', label: 'Abdominals', latin: 'musculus rectus abdominis', region: 'core', bone: 'spine', t0: 0.0, t1: 1.0578, lateral: 0, sagittal: 0.03, width: 0.055 },
  obliques: { id: 'obliques', label: 'Obliques', latin: 'musculi obliqui abdominis', region: 'core', bone: 'spine', t0: 0.0944, t1: 0.9444, lateral: 0.05, sagittal: 0.012, width: 0.04 },

  gluteus: { id: 'gluteus', label: 'Glutes', latin: 'musculus gluteus maximus', region: 'lower', bone: 'thigh', t0: -0.06, t1: 0.24, lateral: 0, sagittal: -0.03, width: 0.066 },
  hipFlexors: { id: 'hipFlexors', label: 'Hip flexors', latin: 'musculus iliopsoas', region: 'lower', bone: 'thigh', t0: -0.04, t1: 0.2, lateral: -0.01, sagittal: 0.03, width: 0.036 },
  quadriceps: { id: 'quadriceps', label: 'Quadriceps', latin: 'musculus quadriceps femoris', region: 'lower', bone: 'thigh', t0: 0.14, t1: 0.96, lateral: 0, sagittal: 0.024, width: 0.052 },
  hamstrings: { id: 'hamstrings', label: 'Hamstrings', latin: 'musculi ischiocrurales', region: 'lower', bone: 'thigh', t0: 0.12, t1: 0.94, lateral: 0, sagittal: -0.026, width: 0.048 },
  adductors: { id: 'adductors', label: 'Adductors', latin: 'musculi adductores', region: 'lower', bone: 'thigh', t0: 0.08, t1: 0.78, lateral: -0.024, sagittal: -0.006, width: 0.03 },
  gastrocnemius: { id: 'gastrocnemius', label: 'Calves', latin: 'musculus gastrocnemius', region: 'lower', bone: 'shin', t0: 0.04, t1: 0.62, lateral: 0, sagittal: -0.024, width: 0.046 },
  tibialisAnterior: { id: 'tibialisAnterior', label: 'Shin', latin: 'musculus tibialis anterior', region: 'lower', bone: 'shin', t0: 0.06, t1: 0.72, lateral: 0.01, sagittal: 0.016, width: 0.03 },
};
