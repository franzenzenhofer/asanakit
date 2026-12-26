import type { RefObject } from 'preact';
import { useState } from 'preact/hooks';
import { duplicateSteps, removeSteps, type StepPlace } from '../../engine/step-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import type { GroupCommands } from './steps-commands.js';
import type { Deeds } from './use-deeds.js';
import { useMoving } from './use-moving.js';
import type { UsedOpening } from './use-opening.js';
import type { Selection } from './use-selection.js';
import { duplicatedWords, removedStepsWords, type Group } from './words.js';
import type { OpenWork } from './workbench.js';

type Places = readonly StepPlace[];

interface StepsProps {
  readonly work: OpenWork;
  readonly opening: UsedOpening;
  readonly selection: Selection;
  readonly deeds: Deeds;
  /** The list on the page. */
  readonly list: RefObject<HTMLDivElement>;
}

interface Asked {
  readonly places: Places;
  readonly group: Group;
  readonly onPick: (section: number) => void;
  readonly onClose: () => void;
}

interface UsedSteps extends Pick<ReturnType<typeof useMoving>, 'move' | 'said'> {
  /** They stay the same functions. */
  readonly commands: GroupCommands;
  /** The steps that wait for somebody to choose their section. */
  readonly asked: Asked | undefined;
}

interface Question {
  readonly ask: (places: Places) => void;
  readonly asked: Asked | undefined;
}

/** To which section steps are to go. */
const useQuestion = (groupOf: (places: Places) => Group, moveTo: (places: Places, section: number) => void): Question => {
  const [places, setPlaces] = useState<Places>();
  const onClose = (): void => setPlaces(undefined);
  const onPick = (moving: Places) => (section: number): void => {
    onClose();
    moveTo(moving, section);
  };
  return { ask: useSteady((next: Places) => setPlaces(next)), asked: places && { places, group: groupOf(places), onPick: onPick(places), onClose } };
};

/** What a teacher does to one step, or to all that are selected. */
export const useSteps = ({ work, opening, selection, deeds: { act }, list }: StepsProps): UsedSteps => {
  const { bench } = work;
  const { sections } = bench.look();
  const groupOf = (places: Places): Group =>
    ({ name: places.map(({ section, step }) => sections[section]?.steps[step]?.words.name).join(', '), count: places.length });
  const isSelecting = selection.picked !== undefined;
  const { move, moveBy, moveTo, said } = useMoving({ work, opening, isSelecting, list, groupOf });
  const { ask, asked } = useQuestion(groupOf, moveTo);

  const onDuplicate = useSteady((places: Places): void => {
    act((sheet) => duplicateSteps(sheet, places), duplicatedWords(groupOf(places)));
    const last = places.at(-1);
    // The copies are what somebody wants to move next.
    if (isSelecting && last !== undefined) {
      selection.choose(bench.session.state.document, places.map((_, index) => ({ ...last, step: last.step + 1 + index })));
    }
  });
  const onRemove = useSteady((places: Places): void => {
    act((sheet) => removeSteps(sheet, places), removedStepsWords(groupOf(places)));
    if (isSelecting) return;
    // The next one takes the number, and the pressed button is gone.
    opening.shut();
    list.current?.focus({ preventScroll: true });
  });
  return { move, said, asked, commands: { onDuplicate, onRemove, onMoveBy: useSteady(moveBy), onMoveTo: ask } };
};
