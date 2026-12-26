/** What Import does with everything in a file together. A collection names the rest by its id, and some of it gets another one here. */
import { itemKey, type CollectionItem } from '../engine/collection-edits.js';
import { checkedDocument } from '../engine/documents.js';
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

/** The new ids of what is kept beside another version, by what the file calls it. */
const newIds = (items: readonly Item[], plans: readonly Planned[]): ReadonlyMap<string, string> =>
  new Map(plans.flatMap(({ change }, index) => {
    const item = items[index];
    if (item === undefined || change === undefined || !('text' in change)) return [];
    const { id } = checkedDocument(change.text);
    return id === item.id ? [] : [[itemKey(item), id] as const];
  }));

/** The collection with the ids that its items have here. Its content is another one then, and by its first hash the same file is known again. */
const withNewIds = async (incoming: Incoming, ids: ReadonlyMap<string, string>): Promise<Incoming> => {
  const { document } = await readWork('collection', incoming.source);
  const { items = [] } = document;
  if (!items.some((item) => ids.has(itemKey(item)))) return incoming;
  const here = (item: CollectionItem): CollectionItem => ({ ...item, id: ids.get(itemKey(item)) ?? item.id });
  return { ...incoming, source: { text: writeWork({ ...document, items: items.map(here) }) }, earlierHashes: [...incoming.earlierHashes, incoming.hash] };
};

/** The plan of each item, in their order. The changes belong into one step of the store. */
export const planAll = async (items: readonly Item[], choiceOf: ChoiceOf): Promise<readonly Planned[]> => {
  const others = items.filter(({ kind }) => kind !== 'collection');
  const plans = await Promise.all(others.map((item) => planOne(item, choiceOf)));
  const ids = newIds(others, plans);
  const planOf = async (item: Item): Promise<Planned> => {
    const known = plans[others.indexOf(item)];
    return known ?? planOne({ ...item, incoming: await withNewIds(item.incoming, ids) }, choiceOf);
  };
  return Promise.all(items.map(planOf));
};
