/** What a teacher says about one step of a sheet, as edits for its session. */
import {
  isCameraPresetId, replaceStep, stepAt, type Breath, type CameraPresetId, type SheetSpecInput, type SheetStep, type StepPlace, type StepSide,
} from '@franzenzenhofer/asanakit-engine';

export { duplicateSteps, moveSteps, placeGroupBeside, removeSteps, stepAt, type SheetStep, type StepPlace } from '@franzenzenhofer/asanakit-engine';

/** On each side. A step is held for a number of breaths or for a time, and never for both. */
export interface Hold {
  readonly unit: 'breaths' | 'seconds';
  readonly amount: number;
}

/** `asana`: from where the asana itself is seen. `own`: from an angle that has no name. */
export type SeenFrom = 'asana' | 'own' | CameraPresetId;

/** Everything there is to say about a step, also where its file says nothing. */
export interface StepDetails {
  /** `none`: once, as the asana is drawn. */
  readonly side: StepSide;
  readonly hold: Hold;
  readonly breath: Breath | 'unsaid';
  /** Empty for none. */
  readonly note: string;
  readonly seenFrom: SeenFrom;
}

export type StepEdit = Partial<StepDetails>;

const seenFromOf = (camera: SheetStep['camera']): SeenFrom => {
  if (camera === undefined) return 'asana';
  if (typeof camera !== 'string') return 'own';
  return camera === 'side' ? 'right' : camera;
};

export const stepDetails = (sheet: SheetSpecInput, place: StepPlace): StepDetails => {
  const { side = 'none', count = 1, seconds, breath = 'unsaid', note = '', camera } = stepAt(sheet, place);
  return {
    side, breath, note,
    hold: seconds === undefined ? { unit: 'breaths', amount: count } : { unit: 'seconds', amount: seconds },
    seenFrom: seenFromOf(camera),
  };
};

const holdKeys = ({ unit, amount }: Hold): object =>
  (unit === 'seconds' ? { count: undefined, seconds: amount } : { count: amount === 1 ? undefined : amount, seconds: undefined });

/** As the file says it. What goes without saying becomes `undefined`. */
const keysOf = ({ side, hold, breath, note, seenFrom }: StepEdit): object => ({
  ...(side === undefined ? {} : { side: side === 'none' ? undefined : side }),
  ...(hold === undefined ? {} : holdKeys(hold)),
  ...(breath === undefined ? {} : { breath: breath === 'unsaid' ? undefined : breath }),
  ...(note === undefined ? {} : { note: note.trim() || undefined }),
  ...(seenFrom === undefined ? {} : { camera: isCameraPresetId(seenFrom) ? seenFrom : undefined }),
});

export const editStep = (sheet: SheetSpecInput, place: StepPlace, edit: StepEdit): SheetSpecInput => {
  const step = stepAt(sheet, place);
  const said = Object.entries({ ...step, ...keysOf(edit) }).filter(([, value]) => value !== undefined);
  return replaceStep(sheet, place, { ...Object.fromEntries(said), pose: step.pose });
};

interface HoldLimits {
  readonly min: number;
  readonly max: number;
  /** What one tap adds or takes away. */
  readonly step: number;
}

/** 108 breaths are the most that is counted, and an hour is the longest rest. */
export const HOLD_LIMITS: Readonly<Record<Hold['unit'], HoldLimits>> = { breaths: { min: 1, max: 108, step: 1 }, seconds: { min: 5, max: 3600, step: 5 } };

/** A calm breath takes about this long. */
const SECONDS_IN_A_BREATH = 5;

/** The same hold in the other unit, so that nobody has to begin again, as far as that unit goes. */
export const inUnit = (hold: Hold, unit: Hold['unit']): Hold => {
  if (hold.unit === unit) return hold;
  const amount = unit === 'seconds' ? hold.amount * SECONDS_IN_A_BREATH : Math.round(hold.amount / SECONDS_IN_A_BREATH);
  const { min, max } = HOLD_LIMITS[unit];
  return { unit, amount: Math.min(max, Math.max(min, amount)) };
};

interface Offer<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

const SIDES: readonly Offer<StepSide>[] = [
  { value: 'none', label: 'One' }, { value: 'both', label: 'Both sides' }, { value: 'left', label: 'Left' }, { value: 'right', label: 'Right' },
];

interface SideQuestion {
  /** Whether the asana has a left and a right. */
  readonly hasSides: boolean;
  readonly chosen: StepSide;
}

/** An asana without sides has nothing to choose. A step that asks one of these for a side cannot be drawn, so it is offered the way out. */
export const sideChoices = ({ hasSides, chosen }: SideQuestion): readonly Offer<StepSide>[] => {
  if (hasSides) return SIDES;
  return chosen === 'none' ? [] : SIDES.filter(({ value }) => value === 'none' || value === chosen);
};

export const HOLD_UNITS: readonly Offer<Hold['unit']>[] = [{ value: 'breaths', label: 'Breaths' }, { value: 'seconds', label: 'Seconds' }];

export const BREATH_CHOICES: readonly Offer<StepDetails['breath']>[] = [
  { value: 'unsaid', label: 'Not said' }, { value: 'inhale', label: 'Inhale' }, { value: 'exhale', label: 'Exhale' },
  { value: 'hold', label: 'Hold the breath' }, { value: 'free', label: 'Breathe freely' },
];

const ANGLES: readonly Offer<SeenFrom>[] = [
  { value: 'asana', label: 'As in the asana' }, { value: 'front', label: 'Front' }, { value: 'back', label: 'Back' }, { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' }, { value: 'three-quarter', label: '3/4' }, { value: 'top', label: 'Top' },
];

/** Only a file can ask for these, and then they stay a choice as long as they are the chosen one. */
const RARE_ANGLES: readonly Offer<SeenFrom>[] = [{ value: 'bottom', label: 'Below' }, { value: 'own', label: 'An angle of its own' }];

export const seenFromChoices = (chosen: SeenFrom): readonly Offer<SeenFrom>[] => [...ANGLES, ...RARE_ANGLES.filter(({ value }) => value === chosen)];
