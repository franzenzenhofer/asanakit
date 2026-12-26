/** What of an asana or a sheet travels to somebody else, in a link or as a file. */
import { FormatError, packSheet, parsePose, type Origin, type PoseSpec, type PoseSpecInput, type Packing, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { checkedDrawn } from './documents.js';
import { bundledLibrary } from './library.js';
import { siteVersions, type Versions } from './versions.js';
import { readWork, writeWork, type Base, type Source } from './work.js';

/**
 * Nobody sees these in the Studio, so nobody can know that they would go along: the keys of other programs, the day of the
 * last change, and how far the author was with checking the drawing. None of them counts for the hash.
 */
const staysHere = (key: string): boolean => key.startsWith('x-') || key === 'updated' || key === 'review';

/** The same document without them, at every level: a sheet has sections, steps and asanas with keys of their own. */
export const withoutPrivateKeys = <T>(value: T): T => {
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

/** With what only the sender has: own asanas, and what a variation takes from one. */
const sheetForReader = async ({ text, bases = [] }: Source, packing: Packing, versions: readonly PoseSpec[]): Promise<SheetSpecInput> => {
  const { document } = await readWork('sheet', { text });
  // Before packing: a pin has no room for a key inside a pose, so one that is taken out later would make the link long for nothing.
  return packSheet(withoutPrivateKeys(document), packing, { ...bundledLibrary(), versions }, bases.map((base) => parsePose(base)));
};

const textForReader = async (source: Source, packing: Packing, versions: readonly PoseSpec[] = []): Promise<string> => {
  const document = checkedDrawn(source.text).kind === 'pose' ? await poseForReader(source) : await sheetForReader(source, packing, versions);
  return writeWork(withoutPrivateKeys(document));
};

/**
 * The text that a link carries for something the store or the library has. It means the same, by its hash, and whoever has
 * the Studio can draw it: it names nothing by its hash but asanas of the library.
 */
export const linkText = (source: Source): Promise<string> => textForReader(source, 'pins');

/** `drawing-missing`: the sheet names so many asanas in a version that this device cannot get, and a file has to carry them. */
export type FileText = { readonly text: string } | { readonly fault: { readonly code: 'drawing-missing'; readonly count: number } };

const wholeText = async (source: Source, versions: Versions): Promise<FileText> => {
  try {
    return { text: await textForReader(source, 'full', versions.poses()) };
  } catch (error) {
    if (error instanceof FormatError) return { fault: { code: 'drawing-missing', count: error.problems.length } };
    throw error;
  }
};

/**
 * The text of a file for somebody else. It says what the link says, and carries every asana whole, so any program can draw it
 * alone. An older drawing is the one that the pages show, and it is fetched like for them.
 */
export const fileText = async (source: Source, versions = siteVersions): Promise<FileText> => {
  const here = await wholeText(source, versions);
  if ('text' in here) return here;
  await versions.bring((await readWork('sheet', { text: source.text })).document);
  return wholeText(source, versions);
};
