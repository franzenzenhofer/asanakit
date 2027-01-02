/** What the store says about an asana that can be saved: which sheets there are, and where it is already. */
import { libraryPose, librarySheet } from '../../engine/library.js';
import { readWork, type Source, type Work } from '../../engine/work.js';
import { copiesOf, seriesCopy } from '../../remix/copy.js';
import { generalSheet, isGeneral } from '../../remix/general.js';
import { ofDraft, ofLibrary, ofSource, saveList, type Savable, type SaveList, type Target } from '../../remix/save-list.js';
import type { AsanaDraft } from '../../store/draft-record.js';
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

/** The asana on the screen. */
export interface Shown {
  readonly id: string;
  /** What was changed in it and is not saved. */
  readonly draft?: AsanaDraft | undefined;
  /** As a step shows it, which can be another version than the latest. */
  readonly source?: Source | undefined;
}

const inStep = async (source: Source, { id, stored }: { readonly id: string; readonly stored: StoredObject | undefined }): Promise<Savable> => {
  const { keeps, ...savable } = await ofSource(source, { origin: stored?.origin ?? 'made-here', stored });
  // A drawing of the Library needs no place among the asanas of the teacher, an older one neither.
  return stored === undefined && libraryPose(id) !== undefined ? savable : { ...savable, ...(keeps === undefined ? {} : { keeps }) };
};

/** An own asana goes before one of the Library, as on its page. */
const savableOf = async (objects: readonly StoredObject[], { id, draft, source }: Shown): Promise<Savable> => {
  const stored = objects.find((object) => object.kind === 'pose' && object.id === id);
  if (draft !== undefined) return ofDraft(draft, stored);
  if (source !== undefined) return inStep(source, { id, stored });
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
  readonly shown: Shown;
  readonly copyFor: ReturnType<typeof copyMaker>;
}

/** General first, then a copy of the series, then the own sheets, the one that was opened last before the others. */
const loadOffer = async (store: ObjectStore, { shown, copyFor }: Wanted): Promise<Offer> => {
  const [{ objects }, times] = await Promise.all([store.list(), openedTimes()]);
  const own = objects.filter(({ kind, origin }) => kind === 'sheet' && origin === 'made-here');
  const { general, ...refused } = await generalOf(own);
  const others = lastOpenedFirst(own.filter((sheet) => !isGeneral(sheet)), times);
  return { list: await saveList(await savableOf(objects, shown), [...general, ...await copyFor(objects), ...others]), ...refused };
};

let last: { readonly name: string; readonly copyFor: ReturnType<typeof copyMaker> } | undefined;

/**
 * What can be ticked for the asana on the screen. `series` is the sheet that it was opened from. Whoever comes back to the page is
 * offered the same copy of it again, which they may have ticked.
 */
export const offerLoader = (shown: Shown, series = ''): Load => {
  const name = `${series}/${shown.id}`;
  if (last?.name !== name) last = { name, copyFor: copyMaker(series === '' ? undefined : series) };
  const { copyFor } = last;
  return async (store) => loadOffer(store, { shown, copyFor });
};
