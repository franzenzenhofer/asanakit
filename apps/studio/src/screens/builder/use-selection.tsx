import { useState } from 'preact/hooks';
import { stepCount } from '../../engine/step-count.js';
import { stepAt, type SheetStep, type StepPlace } from '../../engine/step-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import { isAt, placesOf } from './places.js';
import type { Sheet } from './workbench.js';

export interface Selection {
  /** The steps that are selected, in the order of the sheet. Undefined while nobody selects. */
  readonly picked: readonly StepPlace[] | undefined;
  readonly start: () => void;
  readonly stop: () => void;
  /** Selects a step, or takes it out again. */
  readonly toggle: (place: StepPlace) => void;
  /** These and no others. */
  readonly choose: (sheet: Sheet, places: readonly StepPlace[]) => void;
}

/** Several steps that something is to be done to. They stay selected wherever they go, and one that Undo brings back is selected again. */
export const useSelection = (sheet: Sheet): Selection => {
  const [chosen, setChosen] = useState<ReadonlySet<SheetStep>>();
  const picked = chosen === undefined || stepCount(sheet) === 0 ? undefined : placesOf(sheet, chosen);
  const choose = (next: Sheet, places: readonly StepPlace[]): void => setChosen(new Set(places.map((place) => stepAt(next, place))));
  return {
    picked,
    choose,
    start: () => setChosen(new Set()),
    stop: () => setChosen(undefined),
    toggle: useSteady((place: StepPlace) => {
      const others = (picked ?? []).filter((other) => !isAt(place)(other));
      choose(sheet, others.length === picked?.length ? [...others, place] : others);
    }),
  };
};
