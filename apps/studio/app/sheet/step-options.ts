import { BREATHS, STEP_SIDES, type PoseSpec, type SheetStep } from '@franzenzenhofer/asanakit-engine';

const MOST_BREATHS = 10;

/** The option after the current one, in the order of the format, starting again after the last. Nothing chosen yet leads to the first. */
const after = <T>(options: readonly [T, ...T[]], current: T | undefined): T =>
  current === undefined ? options[0] : options[options.indexOf(current) + 1] ?? options[0];

/** What one tap on "side" changes in a step. A pose that does not say which side it shows has none to offer, so there it only goes off. */
export const nextSide = ({ side = 'none' }: SheetStep, shows: PoseSpec['shows']): Partial<SheetStep> =>
  ({ side: shows === undefined ? 'none' : after(STEP_SIDES, side) });

/** What one tap on "breath" or the count changes in a step. A step has a count or seconds, never both. */
export const nextBreath = ({ breath }: SheetStep): Partial<SheetStep> =>
  ({ breath: after(BREATHS, breath) });

export const nextCount = ({ count = 1 }: SheetStep): Partial<SheetStep> =>
  ({ count: count >= MOST_BREATHS ? 1 : count + 1, seconds: undefined });
