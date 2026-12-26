/** What a teacher does to a collection, as edits for its session. An edit that changes nothing gives the same collection back. */
import type { DocumentOf } from '@franzenzenhofer/asanakit-engine';
import type { DrawnKind } from './documents.js';
import type { WorkingDocuments } from './work.js';

export type Collection = WorkingDocuments['collection'];

/** A sheet or an asana in a collection. Without a hash it is meant as it is now. */
export type CollectionItem = DocumentOf<'collection'>['items'][number];

/** Two items of one collection never have the same. */
export const itemKey = ({ kind, id }: { readonly kind: string; readonly id: string }): string => `${kind} ${id}`;

export const addItem = (collection: Collection, item: { readonly kind: DrawnKind; readonly id: string }): Collection => {
  const { items = [] } = collection;
  return items.some((one) => itemKey(one) === itemKey(item)) ? collection : { ...collection, items: [...items, item] };
};

export const removeItems = (collection: Collection, keys: ReadonlySet<string>): Collection => {
  const { items = [] } = collection;
  const left = items.filter((item) => !keys.has(itemKey(item)));
  return left.length === items.length ? collection : { ...collection, items: left };
};

/** Puts the item at `from` into another place: `to` is the one it has afterwards. */
export const placeItem = (collection: Collection, from: number, to: number): Collection => {
  const { items = [] } = collection;
  const item = items[from];
  return item === undefined || to === from ? collection : { ...collection, items: items.toSpliced(from, 1).toSpliced(to, 0, item) };
};

export type Way = 'up' | 'down';

/** Each of these items one place further. They keep their order, and one that stands at the edge waits there for the others. */
export const shiftItems = (collection: Collection, keys: ReadonlySet<string>, way: Way): Collection => {
  const { items = [] } = collection;
  const inWay = way === 'up' ? [...items] : items.toReversed();
  let hasMoved = false;
  for (const [index, item] of inWay.entries()) {
    const before = inWay[index - 1];
    if (before === undefined || !keys.has(itemKey(item)) || keys.has(itemKey(before))) continue;
    inWay.splice(index - 1, 2, item, before);
    hasMoved = true;
  }
  return hasMoved ? { ...collection, items: way === 'up' ? inWay : inWay.reverse() } : collection;
};

export const itemCounts = ({ items = [] }: { readonly items?: readonly CollectionItem[] | undefined }): { readonly sheets: number; readonly asanas: number } => {
  const sheets = items.filter(({ kind }) => kind === 'sheet').length;
  return { sheets, asanas: items.length - sheets };
};
