import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { readWork, type Source } from '../../engine/work.js';
import { ownCopy } from '../../remix/copy.js';
import { goTo } from '../../router.js';
import type { StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';

/** The copy that was made last. It looks like its original, so the builder says once what it is. */
export const justMade = signal<string | undefined>(undefined);

const storeCopy = async (sheet: Source): Promise<string> => {
  const { text, bases } = await ownCopy(await readWork('sheet', sheet));
  const [{ id }] = await (await objectStore()).change([{ do: 'add', text, origin: 'made-here', ...(bases === undefined ? {} : { bases }) }]);
  return id;
};

interface MakeOwn {
  readonly make: () => void;
  readonly isBusy: boolean;
  /** Why the last try made nothing. */
  readonly fault: StoreFault | undefined;
}

/** "Make my own" of a sheet: a copy with all its steps is stored, and opened in the builder. */
export const useMakeOwn = (sheet: Source): MakeOwn => {
  const [isBusy, setBusy] = useState(false);
  const [fault, setFault] = useState<StoreFault>();
  const isShown = useRef(true);
  useEffect(() => (): void => { isShown.current = false; }, []);

  const make = async (): Promise<void> => {
    setBusy(true);
    const answer = await answerFrom(() => storeCopy(sheet));
    // Whoever has gone elsewhere meanwhile finds the copy in My work and is not called back.
    if (!isShown.current) return;
    setBusy(false);
    setFault('fault' in answer ? answer.fault : undefined);
    if ('fault' in answer) return;
    justMade.value = answer.value;
    goTo({ page: 'sheet-builder', id: answer.value });
  };
  return { make: () => void make(), isBusy, fault };
};
