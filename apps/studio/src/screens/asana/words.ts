/** What the data of an asana says, in the words of a teacher. */
import { muscleAndSide, type MuscleEntry, type MuscleId } from '../../engine/muscle-choices.js';
import type { FigureView } from '../../engine/render.js';
import { BREATH_WORDS, sentence } from '../../engine/step-words.js';
import { familyWords } from '../library/filters.js';

type Pose = FigureView['pose'];

/** "Standing, level 3". Undefined when the asana has neither. */
export const kindWords = ({ family, difficulty }: Pose): string | undefined => {
  const words = [...(family === undefined ? [] : [familyWords(family)]), ...(difficulty === undefined ? [] : [`level ${difficulty}`])].join(', ');
  return words === '' ? undefined : `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

const GAZE_WORDS: Readonly<Record<NonNullable<Pose['drishti']>, string>> = {
  nasagra: 'Gaze to the tip of the nose.',
  bhrumadhya: 'Gaze between the eyebrows.',
  nabhi: 'Gaze to the navel.',
  'angustha-madhya': 'Gaze to the thumbs.',
  hastagra: 'Gaze to the hand.',
  padayoragra: 'Gaze to the toes.',
  parsva: 'Gaze far to the side.',
  urdhva: 'Gaze up.',
};

/** "Exhale. Gaze to the hand." Empty when the asana says neither. */
export const practiceLine = ({ breath, drishti }: Pose): string =>
  [...(breath === undefined ? [] : [sentence([BREATH_WORDS[breath]])]), ...(drishti === undefined ? [] : [GAZE_WORDS[drishti]])].join(' ');

/** Where somebody feels it, and not the names of the muscles: on both sides, and on the one that takes the place of SIDE. */
const MUSCLE_WORDS: Readonly<Record<MuscleId, readonly [both: string, one: string]>> = {
  deltoid: ['shoulders', 'SIDE shoulder'],
  rotatorCuff: ['deep muscles of the shoulders', 'deep muscles of the SIDE shoulder'],
  biceps: ['front of the upper arms', 'front of the SIDE upper arm'],
  triceps: ['back of the upper arms', 'back of the SIDE upper arm'],
  forearmFlexors: ['forearms', 'SIDE forearm'],
  pectoralis: ['chest', 'SIDE side of the chest'],
  latissimus: ['sides of the back', 'SIDE side of the back'],
  trapezius: ['neck and upper back', 'SIDE side of the neck and upper back'],
  serratus: ['sides of the ribs', 'SIDE side of the ribs'],
  erectorSpinae: ['muscles along the spine', 'muscles along the SIDE side of the spine'],
  rectusAbdominis: ['belly', 'belly'],
  obliques: ['sides of the waist', 'SIDE side of the waist'],
  gluteus: ['buttocks', 'SIDE buttock'],
  hipFlexors: ['front of the hips', 'front of the SIDE hip'],
  quadriceps: ['front of the thighs', 'front of the SIDE thigh'],
  hamstrings: ['back of the thighs', 'back of the SIDE thigh'],
  adductors: ['inner thighs', 'SIDE inner thigh'],
  gastrocnemius: ['calves', 'SIDE calf'],
  tibialisAnterior: ['front of the shins', 'front of the SIDE shin'],
};

const wordsOf = (entry: MuscleEntry): string => {
  const { muscle, side } = muscleAndSide(entry);
  const [both, one] = MUSCLE_WORDS[muscle];
  return side === 'both' ? both : one.replace('SIDE', side);
};

const listed = (muscles: readonly MuscleEntry[]): string | undefined => {
  const words = muscles.map(wordsOf).join(', ');
  return words === '' ? undefined : `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

/** Where it works and where it stretches, each in one line. Undefined where the asana names none. */
export const muscleWords = ({ muscles: { engaged, stretched } }: Pose): { readonly working: string | undefined; readonly stretching: string | undefined } =>
  ({ working: listed(engaged), stretching: listed(stretched) });

export interface Part {
  readonly title: string;
  readonly lines: readonly string[];
}

/** What stands below the cues. The muscles have their own button. A part of which the asana says nothing is left out. */
export const partsOf = ({ cautions, modifications }: Pose): readonly Part[] => [
  { title: 'Take care', lines: cautions },
  { title: 'Other ways to do it', lines: modifications.map(({ text }) => text) },
].filter(({ lines }) => lines.length > 0);

/** Why there is no 3D at the moment. The drawing that is shown instead has the same angle, so nothing else has to be said. */
export const FAULT_3D = {
  'not-loaded': 'The 3D view could not be loaded. Check the connection and try again.',
  'not-started': 'This browser cannot show the 3D view at the moment. The drawing in 2D can be seen from every angle too.',
  stopped: 'The 3D view stopped, because this device needed its memory. Your angle is kept.',
} as const;

export const STATUS_3D = { off: '', loading: 'Loading 3D', on: 'Drag sideways to turn' } as const;

export const OWN_CLOSED = 'Your own asanas cannot be opened, so the variations you made are not shown.';
