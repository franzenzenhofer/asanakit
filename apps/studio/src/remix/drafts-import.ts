/** What Import does with the drafts of a backup. */
import { isDraft, type AsanaDraft, type DraftChange } from '../store/draft-record.js';

export interface DraftsPlan {
  /** They belong into the same step of the store as the objects of the backup. */
  readonly changes: readonly DraftChange[];
  /** Those that stay out, because this device has another draft of the same asana, and what somebody does here is newer in their mind. */
  readonly kept: readonly AsanaDraft[];
  /** How many records this Studio cannot read. The file still has them. */
  readonly unreadable: number;
}

/** All that somebody did in it, to compare two. */
const saysOf = (draft: AsanaDraft | undefined): string => JSON.stringify([draft?.now.text, draft?.typed?.text]);

/** `inFile` are the records as they were found. */
export const planDrafts = (inFile: readonly unknown[], here: readonly AsanaDraft[]): DraftsPlan => {
  const readable = inFile.filter(isDraft);
  const own = new Map(here.map((draft) => [draft.id, draft]));
  const isOther = (draft: AsanaDraft): boolean => saysOf(own.get(draft.id)) !== saysOf(draft);
  return {
    changes: readable.filter(({ id }) => !own.has(id)).map((draft) => ({ do: 'keep-draft', was: undefined, draft })),
    kept: readable.filter((draft) => own.has(draft.id) && isOther(draft)),
    unreadable: inFile.length - readable.length,
  };
};
