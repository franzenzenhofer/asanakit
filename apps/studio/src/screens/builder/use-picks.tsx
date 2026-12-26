import { useEffect, useMemo, useState } from 'preact/hooks';
import { libraryPoses } from '../../engine/library.js';
import { findPicks, listBundled, listOwn, type ListedAsana, type Picks } from '../../engine/pick-list.js';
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
  /** Why the asanas of the teacher cannot be offered. */
  readonly fault: StoreFault | undefined;
  readonly retry: () => void;
}

/** The asanas to pick from. Those of the teacher come with a search, so they are read when one begins and not at every change of the store. */
export const usePicks = (): FoundPicks => {
  const [query] = useState(createQuery);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer<Shelf>>({ value: [] });
  const asked = query.asked.value;
  const isSearched = asked !== '';
  useEffect(() => {
    if (!isSearched) return undefined;
    let isShown = true;
    void answerFrom(loadOwn).then((loaded) => { if (isShown) setAnswer(loaded); });
    return (): void => { isShown = false; };
  }, [isSearched, attempt]);
  const found = useMemo(() => findPicks(asked, { own: 'value' in answer ? answer.value : [], library: LIBRARY }), [asked, answer]);
  return { query, found, fault: 'fault' in answer ? answer.fault : undefined, retry: () => setAttempt(attempt + 1) };
};
