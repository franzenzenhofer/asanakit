import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { placeGroupBeside, type StepPlace } from '../../engine/step-edits.js';
import { Button } from '../../ui/button.js';
import type { Sheet } from './workbench.js';

/** The ways to move without dragging, in the order of their buttons. */
const MOVES = ['up', 'down', 'section'] as const;

export type MoveCommand = (typeof MOVES)[number];

type Places = readonly StepPlace[];

/** What can be done to one step, or to all that are selected. */
export interface GroupCommands {
  readonly onMoveBy: (places: Places, direction: 'up' | 'down') => void;
  /** Asks for the section first. */
  readonly onMoveTo: (places: Places) => void;
  readonly onDuplicate: (places: Places) => void;
  readonly onRemove: (places: Places) => void;
}

interface StepsCommandsProps extends GroupCommands {
  readonly sheet: Sheet;
  readonly places: Places;
  /** The one that has the focus from the start. */
  readonly startsAt?: MoveCommand | undefined;
}

/** Move, for whoever does not drag, Duplicate and Remove. */
export const StepsCommands = ({ sheet, places, startsAt, onMoveBy, onMoveTo, onDuplicate, onRemove }: StepsCommandsProps): JSX.Element => {
  const box = useRef<HTMLDivElement>(null);
  const isNone = places.length === 0;
  const hasNowhere = (direction: 'up' | 'down'): boolean => placeGroupBeside(sheet, places, direction) === undefined;
  useEffect(() => {
    if (startsAt !== undefined) box.current?.querySelectorAll('button')[MOVES.indexOf(startsAt)]?.focus();
  }, []);
  return (
    <div ref={box} class="step-commands">
      <Button atLimit={hasNowhere('up')} onClick={() => onMoveBy(places, 'up')}>Move up</Button>
      <Button atLimit={hasNowhere('down')} onClick={() => onMoveBy(places, 'down')}>Move down</Button>
      {(sheet.sections ?? []).length > 1 && <Button atLimit={isNone} onClick={() => onMoveTo(places)}>Move to section</Button>}
      <Button atLimit={isNone} onClick={() => onDuplicate(places)}>Duplicate</Button>
      <Button kind="destructive" atLimit={isNone} onClick={() => onRemove(places)}>Remove</Button>
    </div>
  );
};
