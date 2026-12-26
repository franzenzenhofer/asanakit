import { useState } from 'preact/hooks';
import type { StepPlace } from '../../engine/step-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import { poseAt } from './places.js';
import type { MoveCommand } from './steps-commands.js';
import type { Sheet } from './workbench.js';

/** `change` leads to the editor, and whoever comes back finds the step open. */
export type StartCommand = MoveCommand | 'change';

export interface OpenedStep extends StepPlace {
  /** The command that has just brought it or the teacher here, and has the focus. */
  readonly startsAt?: StartCommand;
}

/** What is open in the list: the settings of a section, or a step. One thing at a time, so that it is plain what a field belongs to. */
export type Opened = { readonly section: number; readonly isNew: boolean } | OpenedStep;

interface Opening {
  readonly opened: Opened;
  /** Whether what was opened is still at its place. Among other sections or steps the same number is another one. */
  readonly holds: (sheet: Sheet) => boolean;
}

export interface UsedOpening {
  readonly open: Opened | undefined;
  /** Open the settings of a section or a step, or shut them when they are open. */
  readonly toggleSection: (section: number) => void;
  readonly toggleStep: (place: StepPlace) => void;
  /** For the section that comes next. */
  readonly openNew: () => void;
  /** For a step that a command has just moved to its place in `sheet`. */
  readonly openMoved: (sheet: Sheet, step: OpenedStep) => void;
  readonly shut: () => void;
}

const countOf = ({ sections = [] }: Sheet): number => sections.length;

const isSame = (one: Opened | undefined, other: Opened): boolean =>
  one?.section === other.section && ('step' in one ? one.step : undefined) === ('step' in other ? other.step : undefined);

const openingOf = (sheet: Sheet, opened: OpenedStep): Opening => {
  const pose = poseAt(sheet, opened);
  return { opened, holds: (next) => poseAt(next, opened) === pose };
};

/** What is open in the list of this sheet, and what is from the start. */
export const useOpening = (sheet: Sheet, first: OpenedStep | undefined): UsedOpening => {
  const [opening, setOpening] = useState<Opening | undefined>(() => first && openingOf(sheet, first));
  const open = opening?.holds(sheet) === true ? opening.opened : undefined;
  const count = countOf(sheet);
  const toggle = (next: Opening): void => setOpening(isSame(open, next.opened) ? undefined : next);
  return {
    open,
    toggleSection: useSteady((section: number) => toggle({ opened: { section, isNew: false }, holds: (next) => countOf(next) === count })),
    toggleStep: useSteady((place: StepPlace) => toggle(openingOf(sheet, place))),
    openNew: () => setOpening({ opened: { section: count, isNew: true }, holds: (next) => countOf(next) === count + 1 }),
    openMoved: (next, step) => setOpening(openingOf(next, step)),
    shut: () => setOpening(undefined),
  };
};
