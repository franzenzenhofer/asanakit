import type { RefObject } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { isUntouched, type Taken } from '../../engine/insert-parts.js';
import type { ReadSection } from '../../engine/sheet-reading.js';
import { goTo } from '../../router.js';
import { useCloseDialog } from '../use-close-dialog.js';
import type { BuilderRoute } from './builder-route.js';
import { firstNewSection } from './places.js';
import type { Deeds } from './use-deeds.js';
import type { UsedOpening } from './use-opening.js';
import { insertedWords, sectionName, type InsertPurpose } from './words.js';
import type { OpenWork } from './workbench.js';

export interface Inserting {
  readonly purpose: InsertPurpose;
  /** The sheet that gets the parts. Nothing can be inserted from itself. */
  readonly id: string;
  /** Its sections, which the parts can go between. None when it says nothing yet. */
  readonly sections: readonly ReadSection[];
  /** Fails when a drawing is missing, see `isMissingDrawing`. */
  readonly onInsert: (taken: Taken) => Promise<void>;
  readonly onClose: () => void;
}

interface InsertingProps {
  readonly work: OpenWork;
  readonly route: BuilderRoute;
  readonly opening: UsedOpening;
  readonly deeds: Deeds;
  /** The list on the page. */
  readonly list: RefObject<HTMLDivElement>;
}

interface UsedInserting {
  /** Opens the dialog. */
  readonly ask: (purpose: InsertPurpose) => void;
  readonly inserting: Inserting | undefined;
}

/** Back takes a moment. Asked for twice, by somebody and by the end of the insertion, it would lead out of the builder. */
const useCloseOnce = (dialog: Parameters<typeof useCloseDialog>[0]): (() => void) => {
  const close = useCloseDialog(dialog);
  const isClosing = useRef(false);
  if (!dialog.isOpen) isClosing.current = false;
  return () => {
    if (!isClosing.current) close();
    isClosing.current = true;
  };
};

/** Parts of another sheet for this one. The dialog has an address, so Back closes it. */
export const useInserting = ({ work: { bench, state: { document } }, route: { page, id }, opening, deeds, list }: InsertingProps): UsedInserting => {
  const [purpose, setPurpose] = useState<InsertPurpose>('insert');
  const isOpen = page === 'sheet-insert';
  const onClose = useCloseOnce({ isOpen, parent: { page: 'sheet-builder', id } });

  const insert = async (taken: Taken): Promise<void> => {
    await bench.insert(taken, (before) => {
      const { document: after } = bench.session.state;
      const { sections = [] } = after;
      const first = firstNewSection(before, after);
      const names = sections.slice(first, first + taken.parts.length).map(({ name }, index) => sectionName(name, first + index));
      // Among other sections the same number is another one.
      opening.shut();
      deeds.tell(insertedWords({ sections: names, from: taken.from.sheet.name }));
      // When the sections are on the page.
      requestAnimationFrame(() => list.current?.children[first]?.scrollIntoView({ block: 'start' }));
    });
    onClose();
  };

  return {
    ask: (next): void => {
      setPurpose(next);
      goTo({ page: 'sheet-insert', id });
    },
    inserting: isOpen ? {
      purpose, id: document.id, sections: isUntouched(document) ? [] : bench.look().sections, onInsert: insert, onClose,
    } : undefined,
  };
};
