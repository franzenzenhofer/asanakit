import type { SeveralDocuments, FileDocument } from '../../engine/received-file.js';
import type { ReceiveFault } from '../../engine/received.js';
import { planDrafts, type DraftsPlan } from '../../remix/drafts-import.js';
import { decide, type Item } from '../../remix/import.js';
import { planSettings, type SettingsPlan } from '../../remix/settings-import.js';
import type { ObjectList } from '../../store/objects.js';
import { objectStore } from '../../store/opened.js';
import type { ObjectRef, StoredObject, UnreadableObject } from '../../store/record.js';
import { settingsRecord } from '../../store/settings.js';
import { loadReceiving, refuseInsecurePage } from './load-received.js';

/** One that cannot be opened, though its text is right. */
export interface Unopened extends Pick<Item, 'kind' | 'id' | 'name'> {
  readonly fault: ReceiveFault;
}

/** What a file brings, and what happens to each of it. Nothing of it is stored. */
export interface Contents {
  /** What waits for an answer comes first, and what is left out last. */
  readonly items: readonly Item[];
  readonly unopened: readonly Unopened[];
  /** Only of a backup with settings that are not those of this device. */
  readonly settings: SettingsPlan | undefined;
  /** Empty for any file but a backup. */
  readonly drafts: DraftsPlan;
}

type Read = Pick<Item, 'kind' | 'id' | 'name' | 'incoming'> | Unopened;

const readOne = async (document: FileDocument, { places, backupFrom }: SeveralDocuments): Promise<Read> => {
  const { kind, id, name, text, origin } = document;
  const [{ receive }, { earlierOf }] = await Promise.all([loadReceiving(), import('../../engine/received-file.js')]);
  const received = await receive(text, undefined, places);
  if ('fault' in received) return { kind, id, name, fault: received.fault };
  return { kind, id, name, incoming: { kind, ...received, earlierHashes: earlierOf(document, received.hash), origin, from: backupFrom === undefined ? 'somebody' : 'backup' } };
};

/** One after the other, because two of them may need the same drawing from the site. */
const readAll = async (file: SeveralDocuments): Promise<readonly Read[]> => {
  const all: Read[] = [];
  for (const document of file.documents) all.push(await readOne(document, file));
  return all;
};

const canRetry = (one: Read): boolean => 'fault' in one && one.fault.code === 'not-loaded';

const keyOf = ({ kind, id }: ObjectRef): string => `${kind} ${id}`;

const ownByKey = ({ objects, unreadable }: ObjectList): ReadonlyMap<string, StoredObject | UnreadableObject> =>
  new Map([...objects, ...unreadable].map((object) => [keyOf(object), object]));

const RANKS = { ask: 0, add: 1, 'add-beside': 1, replace: 1, skip: 2 } as const;

const decideAll = async (all: readonly Read[], { settings, drafts = [] }: SeveralDocuments): Promise<Contents> => {
  const work = await (await objectStore()).work();
  const own = ownByKey(work);
  const { libraryHash } = await loadReceiving();
  const items = await Promise.all(all.flatMap((one) => ('fault' in one ? [] : [one])).map(async (one): Promise<Item> =>
    ({ ...one, decision: decide(one.incoming, { own: own.get(keyOf(one)), library: await libraryHash(one) }) })));
  return {
    items: items.toSorted((a, b) => RANKS[a.decision.way] - RANKS[b.decision.way]),
    unopened: all.flatMap((one) => ('fault' in one ? [one] : [])),
    settings: planSettings(settings, await settingsRecord()),
    drafts: planDrafts(drafts, work.drafts),
  };
};

/** Reads each document once, and looks again at what the device has whenever that changes. */
export const contentsLoader = (file: SeveralDocuments): (() => Promise<Contents>) => {
  let last: readonly Read[] | undefined;
  return async () => {
    refuseInsecurePage();
    if (last === undefined || last.some(canRetry)) last = await readAll(file);
    return decideAll(last, file);
  };
};
