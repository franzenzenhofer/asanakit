import type { RefObject } from 'preact';
import { useState } from 'preact/hooks';
import { addSection, removeSection } from '../../engine/sheet-edits.js';
import { duplicateStep, removeStep, type StepPlace } from '../../engine/step-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import type { ListCommands, Opened } from './section-list.js';
import { useOpening } from './use-opening.js';
import { duplicatedWords, removedWords, sectionName } from './words.js';
import type { OpenWork, Sheet } from './workbench.js';

/** What was done last and can be taken back, with the sheet as it was right after. */
export interface Deed {
  readonly text: string;
  readonly document: Sheet;
}

interface Sections {
  readonly open: Opened | undefined;
  readonly deed: Deed | undefined;
  readonly addNew: () => void;
  readonly commands: ListCommands;
}

/** Makes, repeats and removes sections and steps, and knows which one is open. `place` is the list. */
export const useSections = ({ bench, state }: OpenWork, place: RefObject<HTMLDivElement>): Sections => {
  const { session } = bench;
  const { sections } = bench.look();
  const { open, openNew, shut, toggleSection, toggleStep } = useOpening(state.document);
  const [deed, setDeed] = useState<Deed>();

  const act = (edit: (sheet: Sheet) => Sheet, text: string): void => {
    session.change(edit);
    setDeed({ text, document: session.state.document });
  };
  const remove = (edit: (sheet: Sheet) => Sheet, text: string): void => {
    act(edit, text);
    // The next one takes the number, and the pressed button is gone.
    shut();
    place.current?.focus({ preventScroll: true });
  };
  const nameAt = ({ section, step }: StepPlace): string => sections[section]?.steps[step]?.words.name ?? '';

  const onRemoveSection = useSteady((index: number): void => {
    const { name = '', steps = [] } = sections[index] ?? {};
    remove((sheet) => removeSection(sheet, index), removedWords(sectionName(name, index), steps.length));
  });
  const onDuplicate = useSteady((step: StepPlace) => act((sheet) => duplicateStep(sheet, step), duplicatedWords(nameAt(step))));
  const onRemove = useSteady((step: StepPlace) => remove((sheet) => removeStep(sheet, step), removedWords(nameAt(step), 0)));

  const addNew = (): void => {
    session.change((sheet) => addSection(sheet, 'New section'));
    openNew();
  };
  return { open, deed, addNew, commands: { session, onToggle: toggleSection, onRemoveSection, onToggleStep: toggleStep, onDuplicate, onRemove } };
};
