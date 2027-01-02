import type { DrawnKind } from '../../engine/documents.js';
import { libraryAsana, librarySheet } from '../../engine/library.js';
import { readSheet, type ReadSection, type SheetReading } from '../../engine/sheet-reading.js';
import type { Source } from '../../engine/work.js';
import { StoreError, type StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { Origin, StoredObject } from '../../store/record.js';
import { arrivedAt } from '../work/arrived.js';
import { workStored } from '../work/leaving.js';

/** A sheet that is open, wherever it comes from. */
export interface OpenSheet {
  readonly origin: Origin | 'library';
  readonly source: Source;
  readonly reading: SheetReading;
}

/** An asana or a sheet of this device, as it is written. */
export type FoundObject =
  | { readonly origin: Origin; readonly source: StoredObject }
  | { readonly origin: 'library'; readonly source: Source };

/**
 * With these no sheet of the library is shown either: a damaged one of the teacher is never replaced by another, and without
 * https there are no hashes to tell which asana a step means.
 */
const FINAL: readonly StoreFault['code'][] = ['unreadable', 'insecure-page'];

/** What the Library has under this id. */
export const bundledObject = (kind: DrawnKind, id: string): Source | undefined => (kind === 'pose' ? libraryAsana(id) : librarySheet(id));

/** One of the teacher, or else one of the library. Another trouble with the store keeps nobody from reading a bundled one. */
export const findObject = async (kind: DrawnKind, id: string): Promise<FoundObject | undefined> => {
  await workStored();
  const own = await answerFrom(async () => (await objectStore()).read(kind, id));
  if ('value' in own && own.value !== undefined) return { origin: own.value.origin, source: own.value };
  const bundled = 'fault' in own && FINAL.includes(own.fault.code) ? undefined : bundledObject(kind, id);
  if (bundled !== undefined) return { origin: 'library', source: bundled };
  if ('fault' in own) throw new StoreError(own.fault);
  return undefined;
};

/** What came by a link or a file, and is nowhere but in this tab. */
interface ArrivedObject {
  readonly origin: 'received';
  readonly source: Source;
}

/** What an address leads to when it is opened to be read, printed or changed. */
export const findWork = async (kind: DrawnKind, id: string): Promise<FoundObject | ArrivedObject | undefined> => {
  const source = arrivedAt(id);
  return source === undefined ? findObject(kind, id) : { origin: 'received', source };
};

export const findSheet = (id: string): ReturnType<typeof findWork> => findWork('sheet', id);

/** The names of the asanas whose drawing could not be fetched. */
export const notLoadedIn = ({ sections }: { readonly sections: readonly ReadSection[] }): readonly string[] =>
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
    last = { ...found, reading };
    return last;
  };
};
