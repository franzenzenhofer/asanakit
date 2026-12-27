import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import { readWork, sourceOf, type Source } from '../../engine/work.js';
import { ownCopy } from '../../remix/copy.js';
import { goTo } from '../../router.js';
import type { StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';

/** The copy that was made last. Until its editor is done, the sheets that count are those of its original. */
export const justMade = signal<string | undefined>(undefined);

/** The copy that still looks like its original, so that its page says what it is. `useOpenWork` sees when that is over. */
export const untouchedCopy = signal<string | undefined>(undefined);

/** Call it right before the copy is opened. */
export const beginCopy = (id: string): void => {
  justMade.value = id;
  untouchedCopy.value = id;
};

/** Nobody needs to be told any more what this copy is. */
export const forgetCopy = (id: string | undefined): void => {
  if (untouchedCopy.value === id) untouchedCopy.value = undefined;
};

const storeCopy = async (kind: DocumentKind, original: Source): Promise<string> => {
  // The store comes first: without https there is no hash for the copy either, and only the store says so.
  const store = await objectStore();
  const copy = sourceOf(await ownCopy(await readWork(kind, original)));
  const [{ id }] = await store.change([{ do: 'add', origin: 'made-here', ...copy }]);
  return id;
};

/** Opens the copy of a sheet that was just made, in the builder. */
export const openCopy = (id: string): void => {
  beginCopy(id);
  goTo({ page: 'sheet-builder', id });
};

interface MakeOwn {
  readonly make: () => void;
  readonly isBusy: boolean;
  /** Why the last try made nothing. */
  readonly fault: StoreFault | undefined;
}

interface Original {
  readonly kind: DocumentKind;
  readonly source: Source;
  /** Opens the copy with this id. */
  readonly open: (id: string) => void;
}

/** "Make my own": a copy of a sheet with all its steps, or a variation of an asana, is stored, and opened. */
export const useMakeOwn = ({ kind, source, open }: Original): MakeOwn => {
  const [isBusy, setBusy] = useState(false);
  const [fault, setFault] = useState<StoreFault>();
  const isShown = useRef(true);
  useEffect(() => (): void => { isShown.current = false; }, []);

  const make = async (): Promise<void> => {
    setBusy(true);
    const answer = await answerFrom(() => storeCopy(kind, source));
    // Whoever has gone elsewhere meanwhile finds the copy in My work and is not called back.
    if (!isShown.current) return;
    setBusy(false);
    setFault('fault' in answer ? answer.fault : undefined);
    if ('fault' in answer) return;
    open(answer.value);
  };
  return { make: () => void make(), isBusy, fault };
};
