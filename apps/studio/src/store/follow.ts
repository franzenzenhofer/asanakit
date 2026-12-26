import { StoreError, type StoreFault } from './faults.js';

/** What came of asking the store. */
export type Answer<Value> = { readonly value: Value } | { readonly fault: StoreFault };

export const answerFrom = async <Value>(load: () => Promise<Value>): Promise<Answer<Value>> => {
  try {
    return { value: await load() };
  } catch (error) {
    if (error instanceof StoreError) return { fault: error.fault };
    throw error;
  }
};

interface Following<Value> {
  readonly load: () => Promise<Value>;
  /** Calls the listener when something has changed, and gives back what ends that. */
  readonly onNews: (listener: () => void) => () => void;
  readonly show: (answer: Answer<Value>) => void;
}

/**
 * Loads now, and again after every change, until the function it gives back is called. It never loads twice at the same
 * time: however much changes meanwhile, one more load follows, so another tab that stores every moment is no burden.
 */
export const follow = <Value>({ load, onNews, show }: Following<Value>): (() => void) => {
  let isWanted = true;
  let isRunning = false;
  let isOutdated = false;
  const run = async (): Promise<void> => {
    isOutdated = true;
    if (isRunning) return;
    isRunning = true;
    while (isOutdated && isWanted) {
      isOutdated = false;
      const answer = await answerFrom(load);
      if (isWanted) show(answer);
    }
    isRunning = false;
  };
  const stop = onNews(() => void run());
  void run();
  return () => {
    isWanted = false;
    stop();
  };
};
