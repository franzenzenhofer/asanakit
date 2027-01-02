/** What the teacher touched last, which is the one card at the top of the start screen, and the order of everything else there. */
import type { AsanaDraft } from '../../store/draft-record.js';
import type { OpenedTimes } from '../../store/recent.js';
import type { Work } from '../my-work/cover.js';

export type LastTouched =
  | { readonly kind: 'sheet'; readonly sheet: Work }
  | { readonly kind: 'draft'; readonly draft: AsanaDraft };

export interface Touched {
  /** Undefined where nothing was made yet. */
  readonly last: LastTouched | undefined;
  /** All but the last one, the latest first. */
  readonly sheets: readonly Work[];
  readonly drafts: readonly AsanaDraft[];
}

const momentOf = (time: string | undefined): number => Date.parse(time ?? '') || 0;

/** A sheet is touched when it is opened, and when something is saved into it from elsewhere. */
const touchOf = (times: OpenedTimes) => ({ object: { id, changedAt } }: Work): number => Math.max(momentOf(times.get(id)), momentOf(changedAt));

/** One without asanas has nothing to go on with, so it is first only where there is nothing else. */
const firstOf = (sheets: readonly Work[]): Work | undefined => sheets.find(({ steps = 0 }) => steps > 0) ?? sheets[0];

const comesBefore = (draft: AsanaDraft, sheet: Work | undefined, touch: (sheet: Work) => number): boolean =>
  sheet === undefined || (sheet.steps ?? 0) === 0 || momentOf(draft.changedAt) >= touch(sheet);

/** An asana that is not finished counts by its last change. Of two at the same moment it is the one that waits. */
export const touched = (sheets: readonly Work[], drafts: readonly AsanaDraft[], times: OpenedTimes): Touched => {
  const touch = touchOf(times);
  const allSheets = sheets.toSorted((one, other) => touch(other) - touch(one));
  const allDrafts = drafts.toSorted((one, other) => momentOf(other.changedAt) - momentOf(one.changedAt));
  const [sheet, [draft, ...otherDrafts]] = [firstOf(allSheets), allDrafts];
  if (draft !== undefined && comesBefore(draft, sheet, touch)) return { last: { kind: 'draft', draft }, sheets: allSheets, drafts: otherDrafts };
  return { last: sheet && { kind: 'sheet', sheet }, sheets: allSheets.filter((one) => one !== sheet), drafts: allDrafts };
};
