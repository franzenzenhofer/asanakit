/** The answer to a newer drawing: take it, or go on with the one that is there. For one sheet, or for all that show an asana. */
import { newerIn, type NewerDrawing } from '../engine/newer.js';
import { ownAsana } from '../engine/sheet-edits.js';
import { withNewer } from '../engine/take-newer.js';
import { swappedEverywhere, usesAsana } from '../engine/used-in.js';
import type { Source } from '../engine/work.js';
import type { Change, Reversal } from '../store/change.js';
import type { Origin, StoredObject } from '../store/record.js';

/** A sheet or an asana that says something else from now on. What it was becomes an earlier version. */
export type Replacement = Extract<Change, { readonly was: StoredObject; readonly text: string }>;

type Named = Pick<NewerDrawing, 'id' | 'hash'>;

/** One asana of a sheet may take what another one leaves, so both are said. */
const answerOf = ({ id, hash }: Named): string => `${id} ${hash}`;

/** Whether the teacher has said no to this one. The next one is asked about again. */
export const isDeclined = ({ declined = [] }: StoredObject, newer: Named): boolean => declined.includes(answerOf(newer));

/** Only with this change the sheet, or the variation, gets another hash. */
export const takingOf = async (was: StoredObject, newer: NewerDrawing): Promise<Replacement> =>
  ({ do: 'replace', was, origin: was.origin, ...await withNewer(was, newer) });

export const declineOf = (was: StoredObject, newer: Named): Extract<Change, { readonly do: 'decline' }> =>
  ({ do: 'decline', was, declined: [...was.declined ?? [], answerOf(newer)] });

export type Former = Source & { readonly origin: Origin };

/** What an object says and whose it is, and nothing else of its record. */
export const saying = ({ text, base, bases, origin }: Former): Former =>
  ({ text, origin, ...(base === undefined ? {} : { base }), ...(bases === undefined ? {} : { bases }) });

/** Undo of a replacement: the object is what it was, with the versions it had. Nothing is left of what was there for a moment. */
export const backTo = (before: StoredObject, stored: StoredObject): Reversal => ({ do: 'take-back', was: stored, before });

/** The sheets of the teacher that show the asana with this id. One that was received stays as it came. */
export const sheetsWith = (objects: readonly StoredObject[], id: string): readonly StoredObject[] =>
  objects.filter((object) => object.kind === 'sheet' && object.origin === 'made-here' && usesAsana(object, id));

/**
 * What brings an asana of My work, as it is now, into the sheets that show it as it was. An asana that was changed for one sheet
 * alone stays, also when it was made from this one.
 */
export const updatesOf = async (objects: readonly StoredObject[], asana: StoredObject): Promise<readonly Replacement[]> => {
  const updates = await Promise.all(sheetsWith(objects, asana.id).map(async (sheet) => {
    const found = await newerIn(sheet, (id) => Promise.resolve(id === asana.id ? asana : undefined));
    const newer = found.find(({ id, as }) => id === asana.id && as === 'pose');
    return newer === undefined ? [] : [await takingOf(sheet, newer)];
  }));
  return updates.flat();
};

/** What puts an asana of My work in the place of its original, which nobody can change, into the sheets that show that. */
export const swapsOf = (objects: readonly StoredObject[], original: string, asana: StoredObject): Promise<readonly Replacement[]> =>
  Promise.all(sheetsWith(objects, original).map(async (was): Promise<Replacement> =>
    ({ do: 'replace', was, origin: was.origin, ...await swappedEverywhere(was, original, ownAsana(asana)) })));
