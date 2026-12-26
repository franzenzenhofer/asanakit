import type { RefObject } from 'preact';
import { useState } from 'preact/hooks';
import { addSection, removeSection } from '../../engine/sheet-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import type { OpenWork } from './builder-head.js';
import type { OpenSection } from './section-list.js';
import { sectionName } from './words.js';
import type { Sheet } from './workbench.js';

/** What was removed last, with the sheet as it was right after. */
export interface Removal {
  readonly name: string;
  readonly steps: number;
  readonly document: Sheet;
}

interface Sections {
  readonly open: OpenSection | undefined;
  readonly removal: Removal | undefined;
  readonly toggle: (index: number) => void;
  readonly addNew: () => void;
  readonly remove: (index: number) => void;
}

/** Makes and removes sections, and knows whose settings are open. `place` is the list. */
export const useSections = ({ bench }: OpenWork, place: RefObject<HTMLDivElement>): Sections => {
  const { session } = bench;
  const { sections } = bench.look();
  const count = sections.length;
  const [opened, setOpened] = useState<OpenSection & { readonly count: number }>();
  const [removal, setRemoval] = useState<Removal>();
  // Among other sections the same number is another section.
  const open = opened?.count === count ? opened : undefined;
  return {
    open,
    removal,
    toggle: useSteady((index: number) => setOpened(open?.index === index ? undefined : { index, isNew: false, count })),
    addNew: (): void => {
      session.change((sheet) => addSection(sheet, 'New section'));
      setOpened({ index: count, isNew: true, count: count + 1 });
    },
    remove: useSteady((index: number): void => {
      const section = sections[index];
      session.change((sheet) => removeSection(sheet, index));
      setRemoval({ name: sectionName(section?.name ?? '', index), steps: section?.steps.length ?? 0, document: session.state.document });
      place.current?.focus({ preventScroll: true });
    }),
  };
};
