import { useState } from 'preact/hooks';
import type { StepPlace } from '../../engine/step-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import type { Opened } from './section-list.js';
import type { Sheet } from './workbench.js';

interface Opening {
  readonly opened: Opened;
  /** Whether what was opened is still at its place. Among other sections or steps the same number is another one. */
  readonly holds: (sheet: Sheet) => boolean;
}

interface UsedOpening {
  readonly open: Opened | undefined;
  /** Open the settings of a section or a step, or shut them when they are open. */
  readonly toggleSection: (section: number) => void;
  readonly toggleStep: (place: StepPlace) => void;
  /** For the section that comes next. */
  readonly openNew: () => void;
  readonly shut: () => void;
}

const countOf = ({ sections = [] }: Sheet): number => sections.length;

const poseAt = ({ sections = [] }: Sheet, { section, step }: StepPlace): string | undefined => sections[section]?.steps[step]?.pose;

const isSame = (one: Opened | undefined, other: Opened): boolean =>
  one?.section === other.section && ('step' in one ? one.step : undefined) === ('step' in other ? other.step : undefined);

/** What is open in the list of this sheet. */
export const useOpening = (sheet: Sheet): UsedOpening => {
  const [opening, setOpening] = useState<Opening>();
  const open = opening?.holds(sheet) === true ? opening.opened : undefined;
  const count = countOf(sheet);
  const toggle = (next: Opening): void => setOpening(isSame(open, next.opened) ? undefined : next);
  return {
    open,
    toggleSection: useSteady((section: number) => toggle({ opened: { section, isNew: false }, holds: (next) => countOf(next) === count })),
    toggleStep: useSteady((place: StepPlace) => {
      const pose = poseAt(sheet, place);
      toggle({ opened: place, holds: (next) => poseAt(next, place) === pose });
    }),
    openNew: () => setOpening({ opened: { section: count, isNew: true }, holds: (next) => countOf(next) === count + 1 }),
    shut: () => setOpening(undefined),
  };
};
