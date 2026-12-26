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

/** The first thing in a record that is no setting of this Studio. */
export interface RefusedSetting {
  readonly field: string;
  readonly received: unknown;
}

export type SettingsReading = { readonly settings: Settings } | { readonly refused: RefusedSetting };

const { print: { style, paper }, startSide } = completeSheet(blankSheet());

/** Of a device where nobody has chosen anything: what the engine takes for a sheet that says nothing. */
export const INITIAL_SETTINGS: Settings = { style, paper, startSide };

const isOneOf = (values: readonly string[]) => (value: unknown): boolean => typeof value === 'string' && values.includes(value);

const CHECKS: Readonly<Record<keyof Settings, (value: unknown) => boolean>> = {
  style: (value) => typeof value === 'string' && isStyleId(value),
  paper: isOneOf(PAPER_IDS),
  startSide: isOneOf(BODY_SIDES),
};

/**
 * Reads a record of the store or of a backup. It is taken as a whole or not at all: whoever chose a style that this Studio
 * does not have must hear of it, and not find another one.
 */
export const readSettings = (record: unknown): SettingsReading => {
  const given = new Map<string, unknown>(Object.entries(record ?? {}));
  const checks = Object.entries(CHECKS);
  const wrong = [...given.keys()].find((field) => !Object.hasOwn(CHECKS, field)) ?? checks.find(([field, isRight]) => !isRight(given.get(field)))?.[0];
  if (wrong !== undefined) return { refused: { field: wrong, received: given.get(wrong) } };
  return { settings: Object.fromEntries(given) as unknown as Settings };
};

/** The settings that count now. `refused`: those of the record cannot be used, so these are the ones of a new device. */
export interface ChosenSettings {
  readonly settings: Settings;
  readonly refused?: RefusedSetting;
}

/** `undefined`: nobody has chosen anything. */
export const chosenFrom = (record: unknown): ChosenSettings =>
  ({ settings: INITIAL_SETTINGS, ...(record === undefined ? {} : readSettings(record)) });

export const styleName = (id: StyleId): string => STYLE_NAMES[id];

const SIDE_NAMES: Readonly<Record<BodySide, string>> = { right: 'Right', left: 'Left' };

/** The right side first, as in the design and in a sheet that says nothing. */
export const SIDE_CHOICES = (['right', 'left'] as const).map((value) => ({ value, label: SIDE_NAMES[value] }));

export { PAPER_CHOICES, STYLE_CHOICES };
