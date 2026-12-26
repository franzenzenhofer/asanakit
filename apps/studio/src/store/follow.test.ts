import { describe, expect, it } from 'vitest';
import { StoreError } from './faults.js';
import { answerFrom, follow, type Answer } from './follow.js';

/** A number that changes, and says so. Every load waits until the test lets it go on. */
const changing = () => {
  const listeners = new Set<() => void>();
  const loads: (() => void)[] = [];
  const shown: Answer<number>[] = [];
  let value = 0;
  const change = (): void => {
    value += 1;
    for (const listener of listeners) listener();
  };
  const load = (): Promise<number> => {
    const read = value;
    return new Promise((resolve) => loads.push(() => resolve(read)));
  };
  const onNews = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const answerLast = async (): Promise<void> => {
    loads.at(-1)?.();
    await new Promise((resolve) => setTimeout(resolve));
  };
  return { change, loads, shown, listeners, answerLast, stop: follow({ load, onNews, show: (answer) => shown.push(answer) }) };
};

describe('following what is stored', () => {
  it('loads at once and after a change', async () => {
    const { change, shown, answerLast } = changing();
    await answerLast();
    change();
    await answerLast();
    expect(shown).toEqual([{ value: 0 }, { value: 1 }]);
  });

  it('answers many changes during a load with one more load', async () => {
    const { change, loads, shown, answerLast } = changing();
    change();
    change();
    change();
    expect(loads).toHaveLength(1);
    await answerLast();
    await answerLast();
    expect(loads).toHaveLength(2);
    expect(shown).toEqual([{ value: 0 }, { value: 3 }]);
  });

  it('shows nothing any more after its end', async () => {
    const { change, loads, shown, listeners, answerLast, stop } = changing();
    stop();
    await answerLast();
    change();
    expect([loads.length, shown.length, listeners.size]).toEqual([1, 0, 0]);
  });
});

describe('an answer of the store', () => {
  it('has the fault as data', async () => {
    expect(await answerFrom(() => Promise.reject(new StoreError({ code: 'storage-full' })))).toEqual({ fault: { code: 'storage-full' } });
  });

  it('does not hide a mistake of the program', async () => {
    await expect(answerFrom(() => Promise.reject(new TypeError('no')))).rejects.toThrow(TypeError);
  });
});
