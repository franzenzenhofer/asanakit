/** What Import does with everything in a file together. A collection names the rest by its id, and some of it gets another one here. */
import { itemKey, type CollectionItem } from '../engine/collection-edits.js';
import { checkedDocument, type ContentHash } from '../engine/documents.js';
import { readWork, writeWork } from '../engine/work.js';
import type { Change } from '../store/change.js';
import { changeFor, outcomeOf, type Choice, type Incoming, type Item, type Outcome } from './import.js';

export interface Planned {
  readonly outcome: Outcome;
  /** Missing for what is left out. */
  readonly change?: Change;
}

type ChoiceOf = (item: Item) => Choice | undefined;

const planOne = async (item: Item, choiceOf: ChoiceOf): Promise<Planned> => {
  const choice = choiceOf(item);
  const change = await changeFor(item.incoming, item.decision, choice);
  return { outcome: outcomeOf(item.decision, choice), ...(change === undefined ? {} : { change }) };
};

/** What came and is kept beside another version, under an id of its own. */
interface Renamed {
  /** The hash it came with. */
  readonly was: ContentHash;
  readonly id: string;
}

/** By what the file calls it. */
type RenamedByKey = ReadonlyMap<string, Renamed>;

const renamedIn = (items: readonly Item[], plans: readonly Planned[]): RenamedByKey =>
  new Map(plans.flatMap(({ change }, index) => {
    const item = items[index];
    if (item === undefined || change === undefined || !('text' in change)) return [];
    const { id } = checkedDocument(change.text);
    return id === item.id ? [] : [[itemKey(item), { was: item.incoming.hash, id }] as const];
  }));

/**
 * An item that means another version than the one that came goes on meaning that one. Any other gets the new id, and names no
 * version: with its new id the thing has another hash, and there is only this one of it.
 */
const itemHere = (item: CollectionItem, byKey: RenamedByKey): CollectionItem => {
  const copy = byKey.get(itemKey(item));
  if (copy === undefined || (item.hash !== undefined && item.hash !== copy.was)) return item;
  const here = { ...item, id: copy.id };
  delete here.hash;
  return here;
};

/** The collection with the ids that its items have here. Its content is another one then, and by its first hash the same file is known again. */
const withNewIds = async (incoming: Incoming, byKey: RenamedByKey): Promise<Incoming> => {
  const { document } = await readWork('collection', incoming.source);
  const { items: before = [] } = document;
  const items = before.map((item) => itemHere(item, byKey));
  if (items.every((item, index) => item === before[index])) return incoming;
  return { ...incoming, source: { text: writeWork({ ...document, items }) }, earlierHashes: [...incoming.earlierHashes, incoming.hash] };
};

/** The plan of each item, in their order. The changes belong into one step of the store. */
export const planAll = async (items: readonly Item[], choiceOf: ChoiceOf): Promise<readonly Planned[]> => {
  const others = items.filter(({ kind }) => kind !== 'collection');
  const plans = await Promise.all(others.map((item) => planOne(item, choiceOf)));
  const byKey = renamedIn(others, plans);
  const planOf = async (item: Item): Promise<Planned> => {
    const known = plans[others.indexOf(item)];
    return known ?? planOne({ ...item, incoming: await withNewIds(item.incoming, byKey) }, choiceOf);
  };
  return Promise.all(items.map(planOf));
};
