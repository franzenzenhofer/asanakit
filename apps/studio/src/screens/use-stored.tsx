import { useCallback, useEffect, useState } from 'preact/hooks';
import { follow, type Answer } from '../store/follow.js';
import { onNews } from '../store/news.js';
import type { ObjectStore } from '../store/objects.js';
import { objectStore } from '../store/opened.js';

interface Followed<Value> {
  /** Undefined until the first answer is there. */
  readonly answer: Answer<Value> | undefined;
  readonly retry: () => void;
}

/** What `load` gives, kept up to date with the store while the screen is shown. It must be the same function at every call. */
export const useFollowed = <Value,>(load: () => Promise<Value>): Followed<Value> => {
  const [answer, setAnswer] = useState<Answer<Value>>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => follow({ load, onNews, show: setAnswer }), [load, attempt]);
  return { answer, retry: () => setAttempt(attempt + 1) };
};

/** The same for something that only the store knows. */
export const useStored = <Value,>(load: (store: ObjectStore) => Promise<Value>): Followed<Value> =>
  useFollowed(useCallback(async () => load(await objectStore()), [load]));
