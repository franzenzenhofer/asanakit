import { useState } from 'preact/hooks';
import { changeFor, outcomeOf, type Choice, type Item, type Outcome } from '../../remix/import.js';
import type { StoreFault } from '../../store/faults.js';
import { noteImported } from '../../store/backup.js';
import { backupOf } from '../../store/backup-age.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';

/** What became of one object. `stored` is what My work has now, and is missing for one that was left out. */
export interface Result {
  readonly outcome: Outcome;
  readonly stored?: StoredObject;
}

interface Storing {
  /** Stores all of it, or nothing. */
  readonly store: (items: readonly Item[], choiceOf?: (item: Item) => Choice | undefined) => void;
  readonly isBusy: boolean;
  readonly fault: StoreFault | undefined;
  /** Only after everything is stored. */
  readonly results: readonly Result[] | undefined;
}

const storeAll = async (items: readonly Item[], choiceOf: (item: Item) => Choice | undefined): Promise<readonly Result[]> => {
  const planned = await Promise.all(items.map(async (item) => {
    const choice = choiceOf(item);
    return { outcome: outcomeOf(item.decision, choice), change: await changeFor(item.incoming, item.decision, choice) };
  }));
  const changes = planned.flatMap(({ change }) => change ?? []);
  const objects = changes.length === 0 ? [] : await (await objectStore()).change(changes);
  const left = objects.values();
  return planned.map(({ outcome, change }) => {
    const stored = change === undefined ? undefined : left.next().value;
    return stored === undefined ? { outcome } : { outcome, stored };
  });
};

/**
 * What came from a backup is in a file that the teacher has, so My work need not ask for a new one at once. Everything is
 * stored already: without this note the reminder only comes too early, and that is nothing to report as a failure.
 */
const note = async (backupFrom: string, items: readonly Item[]): Promise<void> => {
  const backup = backupOf(backupFrom, items.map(({ kind, id, incoming: { hash } }) => ({ kind, id, hash })));
  await answerFrom(() => noteImported(backup));
};

/** The one way of the receive screen into the store. `backupFrom` is the day of the backup that the items are from. */
export const useStoring = (backupFrom?: string): Storing => {
  const [isBusy, setBusy] = useState(false);
  const [fault, setFault] = useState<StoreFault>();
  const [results, setResults] = useState<readonly Result[]>();
  const store = async (items: readonly Item[], choiceOf: (item: Item) => Choice | undefined): Promise<void> => {
    setBusy(true);
    const answer = await answerFrom(() => storeAll(items, choiceOf));
    if ('value' in answer && backupFrom !== undefined) await note(backupFrom, items);
    setBusy(false);
    setFault('fault' in answer ? answer.fault : undefined);
    if ('value' in answer) setResults(answer.value);
  };
  return { store: (items, choiceOf = (): undefined => undefined) => void store(items, choiceOf), isBusy, fault, results };
};
