/** What Import does with the drafts of a backup. */
import { isDraft, type AsanaDraft } from '../store/draft-record.js';

export interface DraftsPlan {
  /** Those that this device takes. */
  readonly comes: readonly AsanaDraft[];
  /** Those that stay out, because this device has another draft of the same asana, and what somebody does here is newer in their mind. */
  readonly kept: readonly AsanaDraft[];
  /** How many records this Studio cannot read. The file still has them. */
  readonly unreadable: number;
}

/** What this device has: the drafts, and the records of drafts that nobody can read, which keep their place. */
interface DraftsHere {
  readonly drafts: readonly AsanaDraft[];
  readonly unreadable: readonly unknown[];
}

/** All that somebody did in it, to compare two. */
const saysOf = ({ now, typed }: AsanaDraft): string => JSON.stringify([now.text, typed?.text]);

const idIn = (record: unknown): unknown => (Object(record) as { readonly id?: unknown }).id;

/** `inFile` are the records as they were found. A file that somebody changed by hand may have one twice, and then the last counts. */
export const planDrafts = (inFile: readonly unknown[], here: DraftsHere): DraftsPlan => {
  const readable = [...new Map(inFile.filter(isDraft).map((draft) => [draft.id, draft])).values()];
  const own = new Map<unknown, string | undefined>([...here.unreadable.map((record) => [idIn(record), undefined] as const), ...here.drafts.map((draft) => [draft.id, saysOf(draft)] as const)]);
  return {
    comes: readable.filter(({ id }) => !own.has(id)),
    kept: readable.filter((draft) => own.has(draft.id) && own.get(draft.id) !== saysOf(draft)),
    unreadable: inFile.filter((record) => !isDraft(record)).length,
  };
};
