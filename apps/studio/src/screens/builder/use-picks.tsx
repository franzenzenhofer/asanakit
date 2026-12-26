import { useEffect, useMemo, useState } from 'preact/hooks';
import { libraryPoses } from '../../engine/library.js';
import { findPicks, listBundled, listOwn, type ListedAsana, type Picks, type Shelves } from '../../engine/pick-list.js';
import type { StoreFault } from '../../store/faults.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import { createQuery, type LateQuery } from '../../ui/late-query.js';

type Shelf = readonly ListedAsana[];

const LIBRARY: Shelf = libraryPoses().map(listBundled);

/** What cannot be read is named in My work, and cannot be put into a sheet. */
const loadOwn = async (): Promise<Shelf> => {
  const { objects } = await (await objectStore()).list();
  return objects.filter(({ kind }) => kind === 'pose').map(listOwn);
};

export interface FoundPicks {
  readonly query: LateQuery;
  readonly found: Picks;
  /** Everything there is. Undefined as long as the asanas of the teacher have not been read. */
  readonly shelves: Shelves<ListedAsana, ListedAsana> | undefined;
  /** Why the asanas of the teacher cannot be offered. */
  readonly fault: StoreFault | undefined;
  readonly retry: () => void;
}

/** The asanas to pick from. Those of the teacher are read once, at the start or when a search begins, and not at every change of the store. */
export const usePicks = ({ readsOwn }: { readonly readsOwn: 'at once' | 'for a search' }): FoundPicks => {
  const [query] = useState(createQuery);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer<Shelf>>();
  const asked = query.asked.value;
  const isNeeded = readsOwn === 'at once' || asked !== '';
  useEffect(() => {
    if (!isNeeded) return undefined;
    let isShown = true;
    void answerFrom(loadOwn).then((loaded) => { if (isShown) setAnswer(loaded); });
    return (): void => { isShown = false; };
  }, [isNeeded, attempt]);
  const shelves = useMemo(() => ({ own: answer && 'value' in answer ? answer.value : [], library: LIBRARY }), [answer]);
  const found = useMemo(() => findPicks(asked, shelves), [asked, shelves]);
  return {
    query, found, fault: answer && 'fault' in answer ? answer.fault : undefined, retry: () => setAttempt(attempt + 1),
    shelves: answer && shelves,
  };
};
