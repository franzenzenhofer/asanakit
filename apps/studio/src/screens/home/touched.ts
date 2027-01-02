/** What the teacher touched last, which is the one card at the top of the start screen, and the order of everything else there. */
import type { AsanaDraft } from '../../store/draft-record.js';
import type { OpenedTimes } from '../../store/recent.js';
import type { StoredObject } from '../../store/record.js';

export type LastTouched =
  | { readonly kind: 'sheet'; readonly sheet: StoredObject }
  | { readonly kind: 'draft'; readonly draft: AsanaDraft };

export interface Touched {
  /** Undefined where nothing was made yet. */
  readonly last: LastTouched | undefined;
  /** All but the last one, the latest first. */
  readonly sheets: readonly StoredObject[];
  readonly drafts: readonly AsanaDraft[];
}

const momentOf = (time: string | undefined): number => Date.parse(time ?? '') || 0;

/** A sheet is touched when it is opened, and when something is saved into it from elsewhere. */
const touchOf = (times: OpenedTimes) => ({ id, changedAt }: StoredObject): number => Math.max(momentOf(times.get(id)), momentOf(changedAt));

/** An asana that is not finished counts by its last change. Of two at the same moment it is the one that waits. */
export const touched = (sheets: readonly StoredObject[], drafts: readonly AsanaDraft[], times: OpenedTimes): Touched => {
  const touch = touchOf(times);
  const [sheet, ...otherSheets] = sheets.toSorted((one, other) => touch(other) - touch(one));
  const [draft, ...otherDrafts] = drafts.toSorted((one, other) => momentOf(other.changedAt) - momentOf(one.changedAt));
  const all = { sheets: sheet === undefined ? [] : [sheet, ...otherSheets], drafts: draft === undefined ? [] : [draft, ...otherDrafts] };
  if (draft !== undefined && (sheet === undefined || momentOf(draft.changedAt) >= touch(sheet))) return { ...all, last: { kind: 'draft', draft }, drafts: otherDrafts };
  return sheet === undefined ? { ...all, last: undefined } : { ...all, last: { kind: 'sheet', sheet }, sheets: otherSheets };
};
