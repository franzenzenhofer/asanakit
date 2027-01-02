/** The list "Save to" as data: the asana on the screen, and what can be ticked for it. */
import { checkedDocument } from '../engine/documents.js';
import { hashOf, showingOf, type Showing } from '../engine/membership.js';
import { bundledAsana, ownAsana, type PickableAsana } from '../engine/sheet-edits.js';
import type { HashedPose } from '../engine/library.js';
import type { StepPlace } from '../engine/step-edits.js';
import { sourceOf, type Source, type Work } from '../engine/work.js';
import type { AsanaDraft, DraftSource } from '../store/draft-record.js';
import type { Origin, StoredObject } from '../store/record.js';
import { isGeneral } from './general.js';

/** The asana on the screen, as a Save takes it. */
export interface Savable {
  readonly asana: PickableAsana;
  /** What it was made from, the nearest first. In a sheet it can take the place of one of these. */
  readonly originals: readonly string[];
  /** Missing for one of the Library, which needs no place among the asanas of the teacher. */
  readonly keeps?: {
    readonly source: Source;
    readonly origin: Origin;
    /** What the store has under its id. */
    readonly stored: StoredObject | undefined;
    /** What it was changed in. It ends with the Save. */
    readonly draft?: AsanaDraft;
  };
}

export const ofLibrary = (asana: HashedPose): Savable => ({ asana: bundledAsana(asana), originals: [] });

const originalsOf = ({ pose, base }: PickableAsana): readonly string[] =>
  [...new Set([...pose.derivedFrom.map(({ id }) => id), ...(base === undefined ? [] : [checkedDocument(base).id])])];

/** An asana of the teacher, one that a sheet of theirs shows, or one that was received. */
export const ofSource = async (source: Source, { origin, stored }: { readonly origin: Origin; readonly stored: StoredObject | undefined }): Promise<Savable> => {
  const asana = ownAsana({ ...source, hash: await hashOf(source) });
  return { asana, originals: originalsOf(asana), keeps: { source, origin, stored } };
};

/** `stored` is what the store has under the id of the asana in the draft. */
export const ofDraft = async (draft: AsanaDraft, stored: StoredObject | undefined): Promise<Savable> => {
  const { asana, originals } = await ofSource(draft.now, { origin: 'made-here', stored });
  return { asana, originals, keeps: { source: draft.now, origin: 'made-here', stored, draft } };
};

/**
 * One line that can be ticked. `shows`: these steps show exactly this asana, and without the tick they go. `replaces`: with the tick it
 * takes the place of what these steps show. `adds`: with the tick it comes to the end of the sheet. `brings`: the sheet is made with the
 * tick, and has the asana at these steps already.
 */
export interface SaveRow {
  /** Stays the same when the list is read again and other steps were moved. */
  readonly key: string;
  readonly does: 'shows' | 'replaces' | 'adds' | 'brings';
  /** The id of the asana that the steps show now. */
  readonly pose?: string;
  /** What is printed at the step. */
  readonly name?: string;
  readonly places: readonly StepPlace[];
  /** Of these steps, as they are printed. */
  readonly numbers: readonly number[];
  /** Whether a note of the teacher stands there. */
  readonly hasNote: boolean;
}

export interface SaveSheet {
  readonly id: string;
  readonly name: string;
  readonly source: Source;
  /** Missing for a sheet that the Save would make: General, a copy of a series or a new one. */
  readonly was?: StoredObject;
  readonly rows: readonly SaveRow[];
}

export interface SaveList {
  readonly savable: Savable;
  readonly sheets: readonly SaveSheet[];
}

/** An own sheet, or one that is not stored yet. */
export type Target = StoredObject | Work<'sheet'>;

const headOf = (target: Target): Omit<SaveSheet, 'rows'> => {
  if (!('document' in target)) return { id: target.id, name: target.name, source: target, was: target };
  const { id, name } = target.document;
  return { id, name, source: sourceOf(target) };
};

const rowsFor = (sheet: string, { id, steps }: Showing, does: 'shows' | 'replaces'): readonly SaveRow[] =>
  steps.map(({ place, numbers, name, hasNote }, index) => ({ key: `${sheet} ${id} ${index}`, does, pose: id, name, places: [place], numbers, hasNote }));

/** A sheet has a drawing of the Library once, so an older one gets newer at all its steps or at none. */
const inOneRow = (rows: readonly SaveRow[]): readonly SaveRow[] =>
  rows.slice(0, 1).map((row) => ({ ...row, places: rows.flatMap(({ places }) => places), numbers: rows.flatMap(({ numbers }) => numbers), hasNote: rows.some(({ hasNote }) => hasNote) }));

const findOriginal = async (source: Source, { asana: { hash }, originals }: Savable): Promise<Showing | undefined> => {
  for (const id of originals) {
    const showing = await showingOf(source, { id, hash });
    if (showing !== undefined) return showing;
  }
  return undefined;
};

const rowsOf = async (sheet: string, source: Source, savable: Savable): Promise<readonly SaveRow[]> => {
  const { pose: { id }, hash } = savable.asana;
  const itself = await showingOf(source, { id, hash });
  if (itself?.version === 'exact') return rowsFor(sheet, itself, 'shows');
  if (itself !== undefined) return savable.keeps === undefined ? inOneRow(rowsFor(sheet, itself, 'replaces')) : rowsFor(sheet, itself, 'replaces');
  // General collects, so a variation comes beside its original there.
  const original = isGeneral({ kind: 'sheet', id: sheet }) ? undefined : await findOriginal(source, savable);
  if (original !== undefined) return rowsFor(sheet, original, 'replaces');
  return [{ key: `${sheet} +`, does: 'adds', places: [], numbers: [], hasNote: false }];
};

/** In a copy of a series that is not stored yet nothing is saved, so no step of it is ticked. */
const asMade = (rows: readonly SaveRow[]): readonly SaveRow[] =>
  (rows.some(({ does }) => does === 'shows') ? inOneRow(rows).map((row) => ({ ...row, does: 'brings', hasNote: false })) : rows);

/** The sheets keep their order. */
export const saveList = async (savable: Savable, targets: readonly Target[]): Promise<SaveList> => {
  const sheets = await Promise.all(targets.map(async (target): Promise<SaveSheet> => {
    const head = headOf(target);
    const rows = await rowsOf(head.id, head.source, savable);
    return { ...head, rows: head.was === undefined ? asMade(rows) : rows };
  }));
  return { savable, sheets };
};

/** The keys of the rows with a tick. */
export type Ticks = ReadonlySet<string>;

const keysOf = (rows: readonly SaveRow[]): readonly string[] => rows.map(({ key }) => key);

const shownIn = ({ sheets }: SaveList): readonly string[] => keysOf(sheets.flatMap(({ rows }) => rows.filter(({ does }) => does === 'shows')));

/** Whether a sheet shows exactly this asana. Without it the button says "Save". */
export const isSaved = (list: SaveList): boolean => shownIn(list).length > 0;

const rowsAt = ({ sheets }: SaveList, at: DraftSource['at']): readonly SaveRow[] =>
  (at === undefined ? [] : sheets.filter(({ was, id }) => was !== undefined && id === at.sheet)).flatMap(({ rows }) =>
    rows.filter(({ does, places }) => does === 'replaces' && places.some(({ section, step }) => section === at?.place.section && step === at.place.step)));

/**
 * What is ticked when the list opens, and what one tap on "Save" does: where the asana is already. When it is in no sheet, the step of an
 * own sheet that it was opened from, or else General.
 */
export const firstTicks = (list: SaveList, at?: DraftSource['at']): Ticks => {
  if (isSaved(list)) return new Set(shownIn(list));
  const opened = rowsAt(list, at ?? list.savable.keeps?.draft?.source.at);
  const general = list.sheets.filter(({ id }) => isGeneral({ kind: 'sheet', id })).flatMap(({ rows }) => rows);
  return new Set(keysOf(opened.length > 0 ? opened : general));
};

/** The ticks after the list was read again, because a sheet was changed elsewhere. What was not in it before is as it is when it opens. */
export const ticksAfter = (before: SaveList, now: SaveList, ticks: Ticks): Ticks => {
  const known = new Set(keysOf(before.sheets.flatMap(({ rows }) => rows)));
  const all = keysOf(now.sheets.flatMap(({ rows }) => rows));
  const shown = new Set(shownIn(now));
  return new Set(all.filter((key) => (known.has(key) ? ticks.has(key) : shown.has(key))));
};
