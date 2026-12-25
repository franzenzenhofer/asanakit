/**
 * The ids a file may name for a figure style, a paper size and a muscle. The
 * format owns the names; the tables in render and anatomy say what each one
 * looks like and are typed by these ids, so an id without an entry does not
 * compile. Bones, landmarks and camera presets are named in core.
 */
export const STYLE_IDS = ['stick', 'anatomy', 'silhouette', 'blueprint', 'ink', 'poster', 'minimal'] as const;

export type StyleId = (typeof STYLE_IDS)[number];

/**
 * The style of every picture, sheet and page that names none: the traditional hand-drawn asana stick
 * figure. The owner decided this; `tests/render/default-figure.test.ts` holds what it looks like.
 */
export const DEFAULT_STYLE_ID: StyleId = 'stick';

export const PAPER_IDS = ['a4', 'letter'] as const;

export type PaperId = (typeof PAPER_IDS)[number];

export const MUSCLE_IDS = [
  'deltoid',
  'rotatorCuff',
  'biceps',
  'triceps',
  'forearmFlexors',
  'pectoralis',
  'latissimus',
  'trapezius',
  'serratus',
  'erectorSpinae',
  'rectusAbdominis',
  'obliques',
  'gluteus',
  'hipFlexors',
  'quadriceps',
  'hamstrings',
  'adductors',
  'gastrocnemius',
  'tibialisAnterior',
] as const;

export type MuscleId = (typeof MUSCLE_IDS)[number];
