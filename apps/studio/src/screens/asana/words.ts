/** What the data of an asana says, in the words of a teacher. */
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

/** Where somebody feels it, and not the names of the muscles. */
const MUSCLE_WORDS: Readonly<Record<Pose['muscles']['engaged'][number], string>> = {
  deltoid: 'shoulders',
  rotatorCuff: 'deep muscles of the shoulders',
  biceps: 'front of the upper arms',
  triceps: 'back of the upper arms',
  forearmFlexors: 'forearms',
  pectoralis: 'chest',
  latissimus: 'sides of the back',
  trapezius: 'neck and upper back',
  serratus: 'sides of the ribs',
  erectorSpinae: 'muscles along the spine',
  rectusAbdominis: 'belly',
  obliques: 'sides of the waist',
  gluteus: 'buttocks',
  hipFlexors: 'front of the hips',
  quadriceps: 'front of the thighs',
  hamstrings: 'back of the thighs',
  adductors: 'inner thighs',
  gastrocnemius: 'calves',
  tibialisAnterior: 'front of the shins',
};

const muscleLine = (what: string, muscles: Pose['muscles']['engaged']): string[] =>
  (muscles.length === 0 ? [] : [`${what}: ${muscles.map((muscle) => MUSCLE_WORDS[muscle]).join(', ')}.`]);

export interface Part {
  readonly title: string;
  readonly lines: readonly string[];
}

/** What stands below the cues. A part of which the asana says nothing is left out. */
export const partsOf = ({ muscles: { engaged, stretched }, cautions, modifications }: Pose): readonly Part[] => [
  { title: 'Take care', lines: cautions },
  { title: 'Other ways to do it', lines: modifications.map(({ text }) => text) },
  { title: 'Muscles', lines: [...muscleLine('Working', engaged), ...muscleLine('Stretching', stretched)] },
].filter(({ lines }) => lines.length > 0);

export const DRAWN_WRONG = 'This drawing is not right yet and will be repaired. Go by the words, not by the figure.';

export const MADE = 'This asana is yours now, and you find it in My work. The original stays as it is.';

/** Why there is no 3D at the moment. The drawing that is shown instead has the same angle, so nothing else has to be said. */
export const FAULT_3D = {
  'not-loaded': 'The 3D view could not be loaded. Check the connection and try again.',
  'not-started': 'This browser cannot show the 3D view at the moment. The drawing in 2D can be seen from every angle too.',
  stopped: 'The 3D view stopped, because this device needed its memory. Your angle is kept.',
} as const;

export const STATUS_3D = { off: '', loading: 'Loading 3D', on: 'Drag sideways to turn' } as const;

export const OWN_CLOSED = 'Your own asanas cannot be opened, so the variations you made are not shown.';
