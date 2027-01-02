/** Which draft belongs to a step of a sheet. */
import { type StepPlace } from '../engine/step-edits.js';
import { draftIdOf, type AsanaDraft, type DraftSource } from '../store/draft-record.js';

interface Wanted {
  readonly id: string;
  readonly at: NonNullable<DraftSource['at']>;
}

/**
 * A draft names the place where its step was. When the steps have moved since, it is the one of this asana whose place shows something
 * else now. `shownAt` is the id of the asana at a place of the sheet as it is.
 */
export const stepDraft = <Draft extends Pick<AsanaDraft, 'id' | 'source'>>(
  drafts: readonly Draft[], wanted: Wanted, shownAt: (place: StepPlace) => string | undefined,
): Draft | undefined => {
  const here = draftIdOf(wanted);
  const isMoved = ({ source: { id, at } }: Draft): boolean =>
    id === wanted.id && at?.sheet === wanted.at.sheet && shownAt(at.place) !== id;
  return drafts.find(({ id }) => id === here) ?? drafts.find(isMoved);
};
