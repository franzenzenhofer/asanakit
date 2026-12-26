import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import { readWork, type Source } from '../../engine/work.js';
import { ownCopy } from '../../remix/copy.js';
import { goTo } from '../../router.js';
import type { StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';

/** The copy that was made last. It looks like its original, so the builder says once what it is. */
export const justMade = signal<string | undefined>(undefined);

const storeCopy = async (kind: DocumentKind, original: Source): Promise<string> => {
  // The store comes first: without https there is no hash for the copy either, and only the store says so.
  const store = await objectStore();
  const { text, base, bases } = await ownCopy(await readWork(kind, original));
  const [{ id }] = await store.change([{
    do: 'add', text, origin: 'made-here', ...(base === undefined ? {} : { base: base.text }), ...(bases === undefined ? {} : { bases }),
  }]);
  return id;
};

/** Opens the copy of a sheet that was just made, in the builder. */
export const openCopy = (id: string): void => {
  justMade.value = id;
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
