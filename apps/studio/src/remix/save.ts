/** What a Save does: the ticks of the list go in, and the changes of one step of the store come out. Nothing is stored here. */
import { hashOf, type ExactAsana } from '../engine/membership.js';
import { savedInto, type SaveEdit } from '../engine/save-edit.js';
import { ownAsana } from '../engine/sheet-edits.js';
import { readWork, sourceOf } from '../engine/work.js';
import type { StoreChange } from '../store/change.js';
import type { StoredObject } from '../store/record.js';
import type { AsanaDraft } from '../store/draft-record.js';
import { asOwnVersion } from './copy.js';
import { backTo } from './pins.js';
import type { Savable, SaveList, SaveRow, SaveSheet, Ticks } from './save-list.js';

/** A sheet, for a message and for a link to it. */
export interface NamedSheet {
  readonly id: string;
  readonly name: string;
}

/** The kinds of changes that a Save has. */
type SaveChange = Extract<StoreChange, { readonly do: 'add' | 'end-draft' }> | (Extract<StoreChange, { readonly do: 'replace' | 'amend' }> & { readonly do: 'replace' });

export interface SavePlan {
  /** All of it, for one call of `change`. Empty when everything is as it was ticked. */
  readonly changes: readonly SaveChange[];
  /** What is saved. It has another id than the asana on the screen when one of its sheets keeps another version of that. */
  readonly asana: ExactAsana;
  /** The sheets that it comes into, in the order of the list. */
  readonly into: readonly NamedSheet[];
  /** The sheets that it goes out of, and is in no more. */
  readonly outOf: readonly NamedSheet[];
}

interface Chosen {
  readonly sheet: SaveSheet;
  readonly edit: SaveEdit;
}

const placesOf = (rows: readonly SaveRow[]): SaveEdit['replaces'] => rows.flatMap(({ places }) => places);

const choiceIn = (sheet: SaveSheet, ticks: Ticks): readonly Chosen[] => {
  const ticked = sheet.rows.filter(({ key }) => ticks.has(key));
  const edit = {
    replaces: placesOf(ticked.filter(({ does }) => does === 'replaces')),
    removes: placesOf(sheet.rows.filter(({ key, does }) => does === 'shows' && !ticks.has(key))),
    adds: ticked.some(({ does }) => does === 'adds'),
  };
  const isMade = ticked.some(({ does }) => does === 'brings');
  return isMade || edit.adds || edit.replaces.length + edit.removes.length > 0 ? [{ sheet, edit }] : [];
};

/** Whether a step keeps another version of this asana beside one that gets the new one. A sheet has an id once. */
const keepsOther = (id: string, { sheet: { rows } }: Chosen, ticks: Ticks): boolean => {
  const others = rows.filter(({ does, pose }) => does === 'replaces' && pose === id);
  return others.some(({ key }) => ticks.has(key)) && others.some(({ key }) => !ticks.has(key));
};

/** The same asana as a variation of its own. The other version keeps the id, here and in every other sheet. */
const apart = async (savable: Savable, keeps: NonNullable<Savable['keeps']>): Promise<Savable> => {
  const { source, draft } = keeps;
  const [start, now] = await Promise.all([draft?.start ?? source, source].map((one) => readWork('pose', one))) as [OpenPose, OpenPose];
  const own = sourceOf(await asOwnVersion(start, now));
  return { ...savable, asana: ownAsana({ ...own, hash: await hashOf(own) }), keeps: { ...keeps, source: own, stored: undefined } };
};

type OpenPose = Awaited<ReturnType<typeof readWork<'pose'>>>;

/** Whatever is saved is among the asanas of the teacher too, so that taking it out of its last sheet does not lose it. */
const keeping = ({ keeps }: Savable): readonly SaveChange[] => {
  if (keeps === undefined) return [];
  const { source, origin, stored, draft } = keeps;
  if (stored === undefined) return [{ do: 'add', origin, ...source }];
  // Without a draft the screen may show an older version out of a sheet, and the latest one stays.
  return draft === undefined || stored.text === source.text ? [] : [{ do: 'replace', was: stored, origin, ...source }];
};

const sheetChange = async ({ sheet: { source, was }, edit }: Chosen, { asana }: Savable): Promise<SaveChange> => {
  const next = { origin: 'made-here', ...await savedInto(source, asana, edit) } as const;
  return was === undefined ? { do: 'add', ...next } : { do: 'replace', was, ...next };
};

const named = (chosen: readonly Chosen[]): readonly NamedSheet[] => chosen.map(({ sheet: { id, name } }) => ({ id, name }));

/** The asana comes first and the end of its draft last. A sheet that nothing was ticked or unticked in is not touched. */
export const planSave = async ({ savable, sheets }: SaveList, ticks: Ticks): Promise<SavePlan> => {
  const chosen = sheets.flatMap((sheet) => choiceIn(sheet, ticks));
  const { asana: { pose: { id } }, keeps } = savable;
  // One of the Library is replaced at all its steps or at none, so it never stands beside another version of itself.
  const meant = keeps !== undefined && chosen.some((one) => keepsOther(id, one, ticks)) ? await apart(savable, keeps) : savable;
  const draft = meant.keeps?.draft;
  return {
    changes: [
      ...keeping(meant), ...await Promise.all(chosen.map((one) => sheetChange(one, meant))),
      ...(draft === undefined ? [] : [{ do: 'end-draft', was: draft } as const]),
    ],
    asana: { id: meant.asana.pose.id, hash: meant.asana.hash },
    into: named(chosen.filter(({ sheet: { was }, edit: { adds, replaces } }) => was === undefined || adds || replaces.length > 0)),
    outOf: named(chosen.filter(({ sheet: { rows }, edit: { adds, replaces } }) => !adds && replaces.length === 0 && !rows.some(({ key }) => ticks.has(key)))),
  };
};

const reverse = (change: SaveChange, stored: StoredObject | AsanaDraft | undefined): StoreChange => {
  if (change.do === 'end-draft') return { do: 'keep-draft', was: undefined, draft: change.was };
  if (change.do === 'add') return { do: 'erase', was: stored as StoredObject };
  return backTo(change.was, stored as StoredObject);
};

/**
 * Undo of a whole Save, for one call of `change`: every sheet is what it was, letter by letter and with its versions, and the draft is
 * there again. `stored` is what the store has answered to the changes. It is refused as a whole when one of them was changed since.
 */
export const undoSave = ({ changes }: Pick<SavePlan, 'changes'>, stored: readonly unknown[]): readonly StoreChange[] =>
  changes.map((change, index) => reverse(change, stored[index] as StoredObject | undefined)).reverse();
