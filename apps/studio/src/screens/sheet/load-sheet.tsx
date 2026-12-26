import type { SheetReading } from '../../engine/sheet-reading.js';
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

interface Engine {
  readonly readSheet: (sheet: Source) => Promise<SheetReading>;
  readonly librarySheet: (id: string) => Promise<Source | undefined>;
  readonly isBundled: (id: string) => boolean;
}

/** The Library comes along with these two, so they are asked for by the first sheet and not by the first page. */
const loadEngine = async (): Promise<Engine> => {
  try {
    const [{ readSheet }, { librarySheet, libraryShelf }] = await Promise.all([import('../../engine/sheet-reading.js'), import('../../engine/library.js')]);
    return { readSheet, librarySheet, isBundled: (id) => libraryShelf().sheetAsWritten(id) !== undefined };
  } catch (cause) {
    throw new StoreError({ code: 'library-failed', reason: String(cause) }, { cause });
  }
};

/**
 * With these no sheet of the library is shown either: a damaged one of the teacher is never replaced by another, and without
 * https there are no hashes to tell which asana a step means.
 */
const FINAL: readonly StoreFault['code'][] = ['unreadable', 'insecure-page'];

/** One of the teacher, or else one of the library. Another trouble with the store keeps nobody from reading a bundled sheet. */
const findSheet = async (id: string, { librarySheet }: Engine): Promise<Omit<OpenSheet, 'reading' | 'hasParent'> | undefined> => {
  const own = await answerFrom(async () => (await objectStore()).read('sheet', id));
  if ('value' in own && own.value !== undefined) return { origin: own.value.origin, source: own.value };
  const bundled = 'fault' in own && FINAL.includes(own.fault.code) ? undefined : await librarySheet(id);
  if (bundled !== undefined) return { origin: 'library', source: bundled };
  if ('fault' in own) throw new StoreError(own.fault);
  return undefined;
};

const canOpen = async (id: string, { isBundled }: Engine): Promise<boolean> => {
  if (isBundled(id)) return true;
  const own = await answerFrom(async () => (await objectStore()).refs());
  return 'value' in own && own.value.some((object) => object.kind === 'sheet' && object.id === id);
};

/** Finds a sheet by its id. Undefined when this device has none. */
export const sheetLoader = (id: string): (() => Promise<OpenSheet | undefined>) => {
  let last: OpenSheet | undefined;
  return async (): Promise<OpenSheet | undefined> => {
    const engine = await loadEngine();
    const found = await findSheet(id, engine);
    if (found === undefined) return undefined;
    // Whatever changes in the store, this runs again. Only another text is another sheet.
    const reading = last?.source.text === found.source.text ? last.reading : await engine.readSheet(found.source);
    last = { ...found, reading, hasParent: reading.from !== undefined && await canOpen(reading.from.id, engine) };
    return last;
  };
};
