/** A collection as one file for somebody else: the list, and after it every sheet and every asana whole. */
import { contentHash, parsePose, writeBundle, type CollectionSpecInput } from '@franzenzenhofer/asanakit-engine';
import type { Collection, CollectionItem } from './collection-edits.js';
import { checkedDocument, checkedDrawn, type DrawnKind } from './documents.js';
import { TEXT_FIELDS, includedIn, saidIn, withoutNotes, type Said } from './included.js';
import { libraryPose } from './library.js';
import { fileText, linkText, withoutPrivateKeys } from './link-text.js';
import type { Source } from './work.js';

/** What this device has for an item: the teacher's own one, or else the one of the Library. */
export type FindSource = (item: CollectionItem) => Promise<Source | undefined>;

export interface CollectionIncluded extends Said {
  readonly sheets: number;
  readonly asanas: number;
  /** The names of the asanas, alone or in a sheet, that the Library does not have as they are. */
  readonly own: readonly string[];
}

interface Packed {
  readonly text: string;
  readonly included: CollectionIncluded;
}

/** `drawing-missing`: these sheets mean asanas in a version that this device cannot get, and a file has to carry them. */
export type CollectionPack =
  | Packed & {
    /** What is not on this device, and so not in the file. */
    readonly missing: readonly CollectionItem[];
    /** Only when there are notes. */
    readonly withoutNotes?: Packed;
  }
  | { readonly fault: { readonly code: 'drawing-missing'; readonly names: readonly string[] } };

interface Part {
  readonly kind: DrawnKind;
  readonly id: string;
  readonly name: string;
  readonly source: Source;
  readonly text: string;
  readonly said: Said;
  /** The names of the asanas that the Library does not have as they are. */
  readonly own: readonly string[];
}

/** What an asana of the Library says is no news from the sender, but for the people and the parents that are named in it. */
const newIn = async (source: Source, text: string): Promise<Pick<Part, 'said' | 'own'>> => {
  const included = includedIn(await linkText(source), text);
  if (included.kind === 'sheet') return { said: included, own: included.own };
  const pose = parsePose(text);
  return libraryPose(pose.id)?.hash === await contentHash(pose) ? { said: { ...included, notes: 0, texts: [] }, own: [] } : { said: included, own: [pose.name] };
};

const partOf = async (source: Source): Promise<Part | { readonly lost: string }> => {
  const document = checkedDrawn(source.text);
  const file = await fileText(source);
  if ('fault' in file) return { lost: document.name };
  const { kind, id, name } = document;
  return { kind, id, name, source, text: file.text, ...await newIn(source, file.text) };
};

const once = <Item>(items: readonly Item[]): readonly Item[] => [...new Set(items)];

const includedOf = (collection: CollectionSpecInput, parts: readonly Part[]): CollectionIncluded => {
  const said = [saidIn(collection), ...parts.map((part) => part.said)];
  const sheets = parts.filter(({ kind }) => kind === 'sheet').length;
  return {
    sheets,
    asanas: parts.length - sheets,
    own: once(parts.flatMap(({ own }) => own)),
    notes: said.reduce((sum, { notes }) => sum + notes, 0),
    people: once(said.flatMap(({ people }) => people)),
    parents: once(said.flatMap(({ parents }) => parents)),
    texts: TEXT_FIELDS.filter((field) => said.some(({ texts }) => texts.includes(field))),
  };
};

/** The list names no version, because the file has the one that counts. */
const packParts = (collection: Collection, parts: readonly Part[]): Packed => {
  const list = { ...withoutPrivateKeys(collection), items: parts.map(({ kind, id }) => ({ kind, id })) };
  return { text: writeBundle([list, ...parts.map(({ text }) => checkedDocument(text))]), included: includedOf(list, parts) };
};

const isPart = (part: Part | { readonly lost: string }): part is Part => 'text' in part;

const partsOf = async (sources: readonly Source[]): Promise<readonly (Part | { readonly lost: string })[]> => {
  const parts: (Part | { readonly lost: string })[] = [];
  // One after the other, because two sheets may need the same drawing from the site.
  for (const source of sources) parts.push(await partOf(source));
  return parts;
};

/** Everything is looked up now, so the file has each item as it is at this moment. */
export const packCollection = async (collection: Collection, find: FindSource): Promise<CollectionPack> => {
  const found = await Promise.all((collection.items ?? []).map(async (item) => ({ item, source: await find(item) })));
  const all = await partsOf(found.flatMap(({ source }) => source ?? []));
  const parts = all.filter(isPart);
  if (parts.length < all.length) return { fault: { code: 'drawing-missing', names: all.flatMap((part) => (isPart(part) ? [] : [part.lost])) } };
  const missing = found.flatMap(({ item, source }) => (source === undefined ? [item] : []));
  const whole = { ...packParts(collection, parts), missing };
  if (whole.included.notes === 0) return whole;
  const silent = await partsOf(parts.map(({ kind, source }) => (kind === 'sheet' ? withoutNotes(source) : source)));
  return { ...whole, withoutNotes: packParts(collection, silent.filter(isPart)) };
};
