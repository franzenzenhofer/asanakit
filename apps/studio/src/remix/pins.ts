/** The answer to a newer drawing: take it, or go on with the one that is there. */
import type { NewerDrawing } from '../engine/newer.js';
import { withNewer } from '../engine/take-newer.js';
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
