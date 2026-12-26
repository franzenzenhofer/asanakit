import { bundledLibrary, librarySheet } from '../../engine/library.js';
import { readSheet, type SheetReading } from '../../engine/sheet-reading.js';
import type { Source } from '../../engine/work.js';
import { StoreError, type StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { Origin } from '../../store/record.js';

/** A sheet that is open, wherever it comes from. */
export interface OpenSheet {
  readonly origin: Origin | 'library';
  readonly source: Source;
  readonly reading: SheetReading;
  /** Whether the sheet it was made from can be opened on this device. */
  readonly hasParent: boolean;
}

/**
 * With these no sheet of the library is shown either: a damaged one of the teacher is never replaced by another, and without
 * https there are no hashes to tell which asana a step means.
 */
const FINAL: readonly StoreFault['code'][] = ['unreadable', 'insecure-page'];

/** One of the teacher, or else one of the library. Another trouble with the store keeps nobody from reading a bundled sheet. */
export const findSheet = async (id: string): Promise<Omit<OpenSheet, 'reading' | 'hasParent'> | undefined> => {
  const own = await answerFrom(async () => (await objectStore()).read('sheet', id));
  if ('value' in own && own.value !== undefined) return { origin: own.value.origin, source: own.value };
  const bundled = 'fault' in own && FINAL.includes(own.fault.code) ? undefined : librarySheet(id);
  if (bundled !== undefined) return { origin: 'library', source: bundled };
  if ('fault' in own) throw new StoreError(own.fault);
  return undefined;
};

/** Whether this device has a sheet with this id. */
export const canOpen = async (id: string): Promise<boolean> => {
  if (bundledLibrary().sheets.has(id)) return true;
  const own = await answerFrom(async () => (await objectStore()).refs());
  return 'value' in own && own.value.some((object) => object.kind === 'sheet' && object.id === id);
};

/** The names of the asanas whose drawing could not be fetched. */
export const notLoadedIn = ({ sections }: SheetReading): readonly string[] =>
  [...new Set(sections.flatMap(({ steps }) => steps).flatMap(({ figure, words }) => ('missing' in figure && figure.missing === 'not-loaded' ? [words.name] : [])))];

/** Finds a sheet by its id. Undefined when this device has none. */
export const sheetLoader = (id: string): (() => Promise<OpenSheet | undefined>) => {
  let last: OpenSheet | undefined;
  return async (): Promise<OpenSheet | undefined> => {
    const found = await findSheet(id);
    if (found === undefined) return undefined;
    // Whatever changes in the store, this runs again. Only another text is another sheet, or a drawing that did not come before.
    const isRead = last?.source.text === found.source.text && notLoadedIn(last.reading).length === 0;
    const reading = isRead && last !== undefined ? last.reading : await readSheet(found.source);
    last = { ...found, reading, hasParent: reading.from !== undefined && await canOpen(reading.from.id) };
    return last;
  };
};
