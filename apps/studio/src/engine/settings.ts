/** What a teacher chooses once for this device. The ids, their order and their names are the engine's. */
import {
  blankSheet, BODY_SIDES, completeSheet, isStyleId, PAPER_IDS, STYLE_NAMES, type BodySide, type PaperId, type StyleId,
} from '@franzenzenhofer/asanakit-engine';
import { PAPER_CHOICES, STYLE_CHOICES } from './print-choices.js';

export interface Settings {
  /** Of every figure that is not part of a sheet, and of new sheets. A sheet always has its own. */
  readonly style: StyleId;
  readonly paper: PaperId;
  readonly startSide: BodySide;
}

/** How figures are drawn and named on every screen. */
export interface DrawingSettings {
  readonly lines: 'fine' | 'medium' | 'strong';
  /** The left side of the body, not the one that is further away. */
  readonly left: 'grey' | 'black';
  readonly names: 'english' | 'both' | 'sanskrit';
}

/** The first thing in a record that is no setting of this Studio. */
export interface RefusedSetting {
  readonly field: string;
  readonly received: unknown;
}

export type SettingsReading = { readonly settings: Settings } | {
  readonly refused: RefusedSetting;
  /** What is right in it, for the page where the rest is chosen again. It counts nowhere else. */
  readonly valid: Partial<Settings>;
};

const { print: { style, paper }, startSide } = completeSheet(blankSheet());

/** Of a device where nobody has chosen anything: what the engine takes for a sheet that says nothing. */
export const INITIAL_SETTINGS: Settings = { style, paper, startSide };

/** As the engine draws when it is asked for nothing. */
export const INITIAL_DRAWING: DrawingSettings = { lines: 'medium', left: 'grey', names: 'both' };

type Choices<Value extends string> = readonly { readonly value: Value; readonly label: string }[];

/** What can be chosen, in the order in which it is offered. */
export const DRAWING_CHOICES: { readonly [Field in keyof DrawingSettings]: Choices<DrawingSettings[Field]> } = {
  lines: [{ value: 'fine', label: 'Fine' }, { value: 'medium', label: 'Medium' }, { value: 'strong', label: 'Strong' }],
  left: [{ value: 'grey', label: 'Grey' }, { value: 'black', label: 'Black' }],
  names: [{ value: 'english', label: 'English' }, { value: 'both', label: 'Both' }, { value: 'sanskrit', label: 'Sanskrit' }],
};

const isOneOf = (values: readonly string[]) => (value: unknown): boolean => typeof value === 'string' && values.includes(value);

const CHECKS: Readonly<Record<keyof Settings, (value: unknown) => boolean>> = {
  style: (value) => typeof value === 'string' && isStyleId(value),
  paper: isOneOf(PAPER_IDS),
  startSide: isOneOf(BODY_SIDES),
};

/**
 * Reads a record of the store or of a backup. It is taken as a whole or not at all: whoever chose a style that this Studio
 * does not have must hear of it, and not find another one. A record with a field that nobody here knows comes from another
 * Studio, where the others may mean something else, so nothing of it is `valid`.
 */
export const readSettings = (record: unknown): SettingsReading => {
  const given = new Map<string, unknown>(Object.entries(record ?? {}));
  const unknown = [...given].find(([field]) => !Object.hasOwn(CHECKS, field));
  if (unknown !== undefined) return { refused: { field: unknown[0], received: unknown[1] }, valid: {} };
  const right = Object.entries(CHECKS).filter(([field, isRight]) => isRight(given.get(field))).map(([field]) => field);
  const [wrong] = Object.keys(CHECKS).filter((field) => !right.includes(field));
  const valid: Partial<Settings> = Object.fromEntries(right.map((field) => [field, given.get(field)]));
  return wrong === undefined ? { settings: valid as Settings } : { refused: { field: wrong, received: given.get(wrong) }, valid };
};

/** `undefined`: nobody has chosen anything. Only then do the settings of a new device count. */
export const chosenFrom = (record: unknown): SettingsReading => (record === undefined ? { settings: INITIAL_SETTINGS } : readSettings(record));

/** What somebody has chosen on this device. Undefined when nobody has, and when this Studio cannot use it. */
export const usableIn = (record: unknown): Settings | undefined => {
  const reading = record === undefined ? undefined : readSettings(record);
  return reading !== undefined && 'settings' in reading ? reading.settings : undefined;
};

/** Undefined as long as one of them is not chosen. */
export const wholeSettings = ({ style, paper, startSide }: Partial<Settings>): Settings | undefined =>
  (style === undefined || paper === undefined || startSide === undefined ? undefined : { style, paper, startSide });

export const styleName = (id: StyleId): string => STYLE_NAMES[id];

const SIDE_NAMES: Readonly<Record<BodySide, string>> = { right: 'Right', left: 'Left' };

/** The right side first, as in the design and in a sheet that says nothing. */
export const SIDE_CHOICES = (['right', 'left'] as const).map((value) => ({ value, label: SIDE_NAMES[value] }));

export { PAPER_CHOICES, STYLE_CHOICES };
