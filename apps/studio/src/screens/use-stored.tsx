import { useEffect, useState } from 'preact/hooks';
import { follow, type Answer } from '../store/follow.js';
import { onNews } from '../store/news.js';
import type { ObjectStore } from '../store/objects.js';
import { objectStore } from '../store/opened.js';

interface Stored<Value> {
  /** Undefined until the store has answered for the first time. */
  readonly answer: Answer<Value> | undefined;
  readonly retry: () => void;
}

/** What the store holds, kept up to date while the screen is shown. `load` must be the same function at every call. */
export const useStored = <Value,>(load: (store: ObjectStore) => Promise<Value>): Stored<Value> => {
  const [answer, setAnswer] = useState<Answer<Value>>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => follow({ load: async () => load(await objectStore()), onNews, show: setAnswer }), [load, attempt]);
  return { answer, retry: () => setAttempt(attempt + 1) };
};
