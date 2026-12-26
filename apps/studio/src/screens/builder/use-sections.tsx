import type { RefObject } from 'preact';
import { addSection, removeSection } from '../../engine/sheet-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import type { Deeds } from './use-deeds.js';
import type { UsedOpening } from './use-opening.js';
import { removedWords, sectionName } from './words.js';
import type { Workbench } from './workbench.js';

interface SectionsProps {
  readonly bench: Workbench;
  readonly opening: UsedOpening;
  readonly deeds: Deeds;
  /** The list on the page. */
  readonly list: RefObject<HTMLDivElement>;
}

interface UsedSections {
  readonly addNew: () => void;
  /** It stays the same function. */
  readonly onRemoveSection: (index: number) => void;
}

/** Makes and removes sections. */
export const useSections = ({ bench, opening, deeds, list }: SectionsProps): UsedSections => {
  const { sections } = bench.look();
  return {
    addNew: (): void => {
      bench.session.change((sheet) => addSection(sheet, 'New section'));
      opening.openNew();
    },
    onRemoveSection: useSteady((index: number): void => {
      const { name = '', steps = [] } = sections[index] ?? {};
      deeds.act((sheet) => removeSection(sheet, index), removedWords(sectionName(name, index), steps.length));
      // The next one takes the number, and the pressed button is gone.
      opening.shut();
      list.current?.focus({ preventScroll: true });
    }),
  };
};
