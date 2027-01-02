import { useState } from 'preact/hooks';
import type { Settings } from '../../engine/settings.js';
import type { Choice, Item, Outcome } from '../../remix/import.js';
import { planAll } from '../../remix/import-all.js';
import type { AsanaDraft } from '../../store/draft-record.js';
import type { StoreFault } from '../../store/faults.js';
import { noteImported } from '../../store/backup.js';
import { backupOf } from '../../store/backup-age.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import { takeSettings } from '../../store/settings.js';

/** What became of one object. `stored` is what My work has now, and is missing for one that was left out. */
export interface Result {
  readonly outcome: Outcome;
  readonly stored?: StoredObject;
}

export interface Storing {
  /** Stores all of it, or nothing. */
  readonly store: (items: readonly Item[], choiceOf?: (item: Item) => Choice | undefined) => void;
  readonly isBusy: boolean;
  readonly fault: StoreFault | undefined;
  /** Only after everything is stored. */
  readonly results: readonly Result[] | undefined;
  /** Whether the settings were taken, after everything else. Undefined when there were none to take. */
  readonly settings: Answer<boolean> | undefined;
  /** How many drafts were stored, in one step with the objects. */
  readonly drafts: number;
}

interface Chosen {
  readonly items: readonly Item[];
  readonly choiceOf: (item: Item) => Choice | undefined;
  readonly drafts: readonly AsanaDraft[];
}

const storeAll = async ({ items, choiceOf, drafts }: Chosen): Promise<readonly Result[]> => {
  const planned = await planAll(items, choiceOf);
  const changes = planned.flatMap(({ change }) => change ?? []);
  const all = [...changes, ...drafts.map((draft) => ({ do: 'keep-draft', was: undefined, draft }) as const)];
  const outcomes = all.length === 0 ? [] : await (await objectStore()).change(all);
  // The drafts come last, and nobody needs them here.
  const left = (outcomes.slice(0, changes.length) as readonly StoredObject[]).values();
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

/** The backup that the items are from. */
interface FromBackup {
  readonly date: string;
  /** Those that this device takes from it. */
  readonly settings: Settings | undefined;
  readonly drafts: readonly AsanaDraft[];
}

/** The one way of the receive screen into the store. */
export const useStoring = (backup?: FromBackup): Storing => {
  const [isBusy, setBusy] = useState(false);
  const [fault, setFault] = useState<StoreFault>();
  const [results, setResults] = useState<readonly Result[]>();
  const [settings, setSettings] = useState<Storing['settings']>();
  const [drafts, setDrafts] = useState(0);
  const store = async (items: readonly Item[], choiceOf: (item: Item) => Choice | undefined): Promise<void> => {
    setBusy(true);
    const answer = await answerFrom(() => storeAll({ items, choiceOf, drafts: backup?.drafts ?? [] }));
    if ('value' in answer && backup !== undefined) {
      setDrafts(backup.drafts.length);
      if (backup.settings !== undefined) setSettings(await answerFrom(takeSettings.bind(undefined, backup.settings)));
      await note(backup.date, items);
    }
    setBusy(false);
    setFault('fault' in answer ? answer.fault : undefined);
    if ('value' in answer) setResults(answer.value);
  };
  return { store: (items, choiceOf = (): undefined => undefined) => void store(items, choiceOf), isBusy, fault, results, settings, drafts };
};
