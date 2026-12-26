import { receive } from '../src/engine/received.js';
import { prepare, recordAfter, type Draft } from '../src/store/change.js';
import type { StoredObject } from '../src/store/record.js';

/** What the store holds after this draft was added, by its own rules, for tests that have no browser. */
export const recordOf = async (draft: Draft, now = '2026-12-25T18:30:00.000Z'): Promise<StoredObject> => {
  const [step] = await prepare([{ do: 'add', ...draft }], []);
  if (step?.do !== 'write') throw new Error('nothing is written');
  return recordAfter(step, undefined, now);
};

export const hashOf = async (text: string): Promise<`sha256:${string}`> => {
  const received = await receive(text);
  if ('fault' in received) throw new Error(received.fault.code);
  return received.hash;
};
