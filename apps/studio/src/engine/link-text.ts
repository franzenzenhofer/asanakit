/** What of an asana or a sheet travels in a link. */
import { packSheet, parsePose, type Origin, type PoseSpecInput, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { checkedDocument } from './documents.js';
import { bundledLibrary } from './library.js';
import { readWork, writeWork, type Base, type Source } from './work.js';

/**
 * Nobody sees these in the Studio, so nobody can know that they would go along: the keys of other programs, the day of the
 * last change, and how far the author was with checking the drawing. None of them counts for the hash.
 */
const staysHere = (key: string): boolean => key.startsWith('x-') || key === 'updated' || key === 'review';

/** The same document without them, at every level: a sheet has sections, steps and asanas with keys of their own. */
const withoutPrivateKeys = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(withoutPrivateKeys) as T;
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !staysHere(key)).map(([key, item]) => [key, withoutPrivateKeys(item)])) as T;
};

const originOf = ({ pose: { id, name, by }, hash }: Base): Origin => ({ id, name, hash, ...(by === undefined ? {} : { by }) });

/** Whole, so that the reader needs nothing else. The base goes to the end of the trail, because nothing else says it any more. */
const poseForReader = async (source: Source): Promise<PoseSpecInput> => {
  const { document, base } = await readWork('pose', source);
  return base === undefined ? document : { ...document, derivedFrom: [...(document.derivedFrom ?? []), originOf(base)] };
};

/** With pins for what the library has. An asana that only the sender has goes along, and so does what a variation takes from one. */
const sheetForReader = async ({ text, bases = [] }: Source): Promise<SheetSpecInput> => {
  const { document } = await readWork('sheet', { text });
  // Before packing: a pin has no room for a key inside a pose, so one that is taken out later would make the link long for nothing.
  return packSheet(withoutPrivateKeys(document), 'pins', bundledLibrary(), bases.map((base) => parsePose(base)));
};

/**
 * The text that a link carries for something the store or the library has. It means the same, by its hash, and whoever has
 * the Studio can draw it: it names nothing by its hash but asanas of the library.
 */
export const linkText = async (source: Source): Promise<string> => {
  const document = checkedDocument(source.text).kind === 'pose' ? await poseForReader(source) : await sheetForReader(source);
  return writeWork(withoutPrivateKeys(document));
};
