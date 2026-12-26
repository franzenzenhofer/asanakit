import type { RefObject } from 'preact';
import { useState } from 'preact/hooks';
import { moveSteps, placeGroupBeside, type StepPlace } from '../../engine/step-edits.js';
import { stepsWithout } from './places.js';
import type { MoveCommand } from './steps-commands.js';
import type { Deed } from './use-deeds.js';
import type { UsedOpening } from './use-opening.js';
import { placedWords, sectionName, type Group } from './words.js';
import type { OpenWork, Sheet } from './workbench.js';

type Places = readonly StepPlace[];

interface MovingProps {
  readonly work: OpenWork;
  readonly opening: UsedOpening;
  /** Whether somebody selects steps. Then none of them is open. */
  readonly isSelecting: boolean;
  /** The list on the page. */
  readonly list: RefObject<HTMLDivElement>;
  readonly groupOf: (places: Places) => Group;
}

interface Moving {
  /** The first of the steps stands at `to` afterwards. */
  readonly move: (places: Places, to: StepPlace) => void;
  readonly moveBy: (places: Places, direction: 'up' | 'down') => void;
  /** To the end of the section. */
  readonly moveTo: (places: Places, section: number) => void;
  /** Where the steps are now, as long as nothing else has changed since. */
  readonly said: string | undefined;
}

const showRow = (list: HTMLElement | null, { section, step }: StepPlace): void =>
  list?.children[section]?.querySelectorAll('.object-row')[step]?.scrollIntoView({ block: 'nearest' });

const wordsFor = (sheet: Sheet, group: Group, { section, step }: StepPlace): string => placedWords(group, {
  section: sectionName(sheet.sections?.[section]?.name ?? '', section), first: step, of: stepsWithout(sheet, section, []),
});

/** Moves one step or several, in one step for undo. */
export const useMoving = ({ work: { bench: { session }, state }, opening, isSelecting, list, groupOf }: MovingProps): Moving => {
  const [last, setLast] = useState<Deed>();

  /** `command`: the step that is open stays open, and the command keeps the focus, so that it can be pressed again. */
  const go = (places: Places, to: StepPlace, command?: MoveCommand): void => {
    const [before, group] = [session.state.document, groupOf(places)];
    session.change((sheet) => moveSteps(sheet, places, to));
    const { document } = session.state;
    // They were dropped where they had been.
    if (document === before) return;
    setLast({ text: wordsFor(document, group, to), document });
    if (command !== undefined && !isSelecting) opening.openMoved(document, { ...to, startsAt: command });
    // When the row is on the page.
    else requestAnimationFrame(() => showRow(list.current, to));
  };

  return {
    move: (places, to) => go(places, to),
    moveBy: (places, direction): void => {
      const to = placeGroupBeside(state.document, places, direction);
      if (to !== undefined) go(places, to, direction);
    },
    moveTo: (places, section) => go(places, { section, step: stepsWithout(state.document, section, places) }, 'section'),
    said: last?.document === state.document ? last.text : undefined,
  };
};
