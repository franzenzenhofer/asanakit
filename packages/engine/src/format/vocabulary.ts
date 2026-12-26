/*
 * The words a file may use, each list once. The format owns the names; the tables in render and anatomy say what a
 * style or a muscle looks like and are typed by these ids, so an id without an entry does not compile. Bones,
 * landmarks and camera presets are named in core, which needs them and may not import the format.
 */

/** What an id looks like: small letters and digits, in groups with one hyphen between them. */
export const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const BREATHS = ['inhale', 'exhale', 'hold', 'free'] as const;

export type Breath = (typeof BREATHS)[number];

/** The sides of a body: what an asymmetric pose can show, and what a sheet can start with. */
export const BODY_SIDES = ['left', 'right'] as const;

export type BodySide = (typeof BODY_SIDES)[number];

/** The side that comes first where a sheet does not say it: so it is in the count of Ashtanga yoga. */
export const DEFAULT_START_SIDE: BodySide = 'right';

/** The sides a step can ask for: one, one after the other, or the pose as it is. */
export const STEP_SIDES = [...BODY_SIDES, 'both', 'none'] as const;

export type StepSide = (typeof STEP_SIDES)[number];

/**
 * Where the eyes look, with plain words for it: the nine gazes of Ashtanga yoga. They are eight here, because far to
 * the right and far to the left are both `parsva`. Section 6 of the spec names the source.
 */
export const DRISHTIS = {
  nasagra: 'tip of the nose',
  bhrumadhya: 'between the eyebrows',
  nabhi: 'navel',
  'angustha-madhya': 'thumbs',
  hastagra: 'hand',
  padayoragra: 'toes',
  parsva: 'far to the side',
  urdhva: 'up',
} as const;

export type DrishtiId = keyof typeof DRISHTIS;

export const DRISHTI_IDS = Object.keys(DRISHTIS) as readonly DrishtiId[];

/** How far the check of a figure against its reference has come. */
export const REVIEW_STATUSES = ['draft', 'reviewed'] as const;

/** The families the bundled poses are sorted into. A file may name any other: teachers have categories of their own. */
export const RECOMMENDED_FAMILIES = [
  'standing', 'forward-fold', 'seated', 'twist', 'backbend', 'core',
  'arm-support', 'arm-balance', 'inversion', 'supine', 'restorative', 'transition',
] as const;

/** The styles in the order they are offered, each with the name a person reads. What a style looks like: `render/styles.ts`. */
export const STYLE_NAMES = {
  stick: 'Hand-drawn',
  blueprint: 'Ruled',
  outline: 'Outline',
  solid: 'Solid',
  anatomy: 'Anatomy',
} as const;

export type StyleId = keyof typeof STYLE_NAMES;

export const STYLE_IDS = Object.keys(STYLE_NAMES) as readonly StyleId[];

/**
 * The style of every picture, sheet and page that names none: the traditional hand-drawn asana stick
 * figure. The owner decided this; `tests/render/default-figure.test.ts` holds what it looks like.
 */
export const DEFAULT_STYLE_ID: StyleId = 'stick';

/** The paper sizes, upright, in millimetres. */
export const PAPERS = {
  a4: { id: 'a4', widthMm: 210, heightMm: 297 },
  letter: { id: 'letter', widthMm: 215.9, heightMm: 279.4 },
} as const;

export type PaperId = keyof typeof PAPERS;

export const PAPER_IDS = Object.keys(PAPERS) as readonly PaperId[];

/** How the paper lies. */
export const ORIENTATIONS = ['portrait', 'landscape'] as const;

export type Orientation = (typeof ORIENTATIONS)[number];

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
