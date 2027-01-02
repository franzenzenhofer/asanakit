/** What the store says about an asana that can be saved: which sheets there are, and where it is already. */
import { libraryPose, librarySheet } from '../../engine/library.js';
import { readWork, type Work } from '../../engine/work.js';
import { copiesOf, seriesCopy } from '../../remix/copy.js';
import { generalSheet, isGeneral } from '../../remix/general.js';
import { ofLibrary, ofSource, saveList, type Savable, type SaveList, type Target } from '../../remix/save-list.js';
import { StoreError, type StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import type { ObjectStore } from '../../store/objects.js';
import { lastOpenedFirst, openedTimes } from '../../store/recent.js';
import type { StoredObject } from '../../store/record.js';
import { currentSettings } from '../../store/settings.js';

export interface Offer {
  readonly list: SaveList;
  /** Why no sheet can be made. Those that are there can still be chosen. */
  readonly refused?: StoreFault;
}

/** An own asana goes before one of the Library, as on its page. */
const savableOf = async (objects: readonly StoredObject[], id: string): Promise<Savable> => {
  const stored = objects.find((object) => object.kind === 'pose' && object.id === id);
  if (stored !== undefined) return ofSource(stored, { origin: stored.origin, stored });
  const bundled = libraryPose(id);
  if (bundled === undefined) throw new StoreError({ code: 'gone', object: { kind: 'pose', id } });
  return ofLibrary(bundled);
};

interface General {
  readonly general: readonly Target[];
  readonly refused?: StoreFault;
}

/** The first Save into it makes it, with the settings of the teacher. */
const generalOf = async (own: readonly StoredObject[]): Promise<General> => {
  const kept = own.find(isGeneral);
  if (kept !== undefined) return { general: [kept] };
  const settings = await answerFrom(currentSettings);
  if ('value' in settings) return { general: [generalSheet(settings.value)] };
  if (settings.fault.code !== 'settings-refused') throw new StoreError(settings.fault);
  return { general: [], refused: settings.fault };
};

export type Load = (store: ObjectStore) => Promise<Offer>;

/** The copy of a series that the Save can make. It is the same one each time, so that its tick stays when the list is read again. */
const copyMaker = (series: string | undefined): ((objects: readonly StoredObject[]) => Promise<readonly Work<'sheet'>[]>) => {
  const source = series === undefined ? undefined : librarySheet(series);
  let copy: Promise<Work<'sheet'>> | undefined;
  return async (objects) => {
    if (source === undefined || series === undefined) return [];
    if (copiesOf(objects, series).length > 0) {
      copy = undefined;
      return [];
    }
    copy ??= readWork('sheet', source).then((work) => seriesCopy(work, objects.filter(({ kind }) => kind === 'sheet').map(({ name }) => name)));
    return [await copy];
  };
};

interface Wanted {
  readonly id: string;
  readonly copyFor: ReturnType<typeof copyMaker>;
}

/** General first, then a copy of the series, then the own sheets, the one that was opened last before the others. */
const loadOffer = async (store: ObjectStore, { id, copyFor }: Wanted): Promise<Offer> => {
  const [{ objects }, times] = await Promise.all([store.list(), openedTimes()]);
  const own = objects.filter(({ kind, origin }) => kind === 'sheet' && origin === 'made-here');
  const { general, ...refused } = await generalOf(own);
  const others = lastOpenedFirst(own.filter((sheet) => !isGeneral(sheet)), times);
  return { list: await saveList(await savableOf(objects, id), [...general, ...await copyFor(objects), ...others]), ...refused };
};

let last: { readonly name: string; readonly load: Load } | undefined;

/**
 * What can be ticked for the asana with this id. `series` is the sheet that it was opened from. Whoever comes back to the page gets the
 * same one again, and with it the copy that they may have ticked.
 */
export const offerLoader = (id: string, series = ''): Load => {
  const name = `${series}/${id}`;
  if (last?.name === name) return last.load;
  const copyFor = copyMaker(series === '' ? undefined : series);
  const load: Load = async (store) => loadOffer(store, { id, copyFor });
  last = { name, load };
  return load;
};
