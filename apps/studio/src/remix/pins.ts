/** The answer to a newer drawing: take it, or go on with the one that is there. */
import type { NewerDrawing } from '../engine/newer.js';
import { withNewer } from '../engine/take-newer.js';
import type { Change } from '../store/change.js';
import type { StoredObject } from '../store/record.js';

type Named = Pick<NewerDrawing, 'id' | 'hash'>;

/** One asana of a sheet may take what another one leaves, so both are said. */
const answerOf = ({ id, hash }: Named): string => `${id} ${hash}`;

/** Whether the teacher has said no to this one. The next one is asked about again. */
export const isDeclined = ({ declined = [] }: StoredObject, newer: Named): boolean => declined.includes(answerOf(newer));

/** Only with this change the sheet, or the variation, gets another hash. */
export const takingOf = async (was: StoredObject, newer: NewerDrawing): Promise<Extract<Change, { readonly do: 'replace' | 'amend' | 'add' }>> =>
  ({ do: 'replace', was, origin: was.origin, ...await withNewer(was, newer) });

export const declineOf = (was: StoredObject, newer: Named): Extract<Change, { readonly do: 'decline' }> =>
  ({ do: 'decline', was, declined: [...was.declined ?? [], answerOf(newer)] });
