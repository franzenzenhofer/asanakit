import type { SheetStep } from '@franzenzenhofer/asanakit-engine';

const SIDES = ['none', 'left', 'right', 'both'] as const;
const BREATHS = ['inhale', 'exhale', 'free'] as const;
const MOST_BREATHS = 10;

/** The option after the current one, starting again after the last. Nothing chosen yet leads to the first. */
const after = <T>(options: readonly [T, ...T[]], current: T | undefined): T =>
  current === undefined ? options[0] : options[options.indexOf(current) + 1] ?? options[0];

/** What one tap on "side", "breath" or the count changes in a step. */
export const nextSide = ({ side = 'none' }: SheetStep): Partial<SheetStep> => ({ side: after(SIDES, side) });

export const nextBreath = ({ breath }: SheetStep): Partial<SheetStep> =>
  ({ breath: after<NonNullable<SheetStep['breath']>>(BREATHS, breath) });

export const nextCount = ({ count = 1 }: SheetStep): Partial<SheetStep> =>
  ({ count: count >= MOST_BREATHS ? 1 : count + 1 });
