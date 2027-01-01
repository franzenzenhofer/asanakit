/** The drafts in the database. They go through the same transactions as the objects, see `change` of the store. */
import { readDocument } from '../engine/documents.js';
import { refuse } from './change.js';
import { answerOf, type Stores } from './db.js';
import { draftRef, isDraft, type AsanaDraft, type DraftChange } from './draft-record.js';

export interface DraftList {
  /** The last changed first. */
  readonly drafts: readonly AsanaDraft[];
  /** The records that nobody can read, as they are stored. A backup carries them. */
  readonly unreadable: readonly unknown[];
}

const isSame = (one: AsanaDraft, other: AsanaDraft): boolean =>
  one.changedAt === other.changedAt && one.now.text === other.now.text && one.typed?.text === other.typed?.text;

/** Refuses when the draft is not the one that the caller has seen. */
const expectStored = (stored: AsanaDraft | undefined, was: AsanaDraft | undefined): void => {
  if (stored === undefined) return was === undefined ? undefined : refuse({ code: 'gone', object: draftRef(was) });
  if (was === undefined) return refuse({ code: 'taken', object: draftRef(stored) });
  return isSame(stored, was) ? undefined : refuse({ code: 'changed-elsewhere', object: draftRef(stored) });
};

const readDraftRecord = (id: string, stored: unknown): AsanaDraft | undefined => {
  if (stored === undefined || isDraft(stored)) return stored;
  return refuse({ code: 'unreadable', object: { kind: 'draft', id, why: { code: 'damaged-record' }, stored } });
};

export const readDraft = async ({ drafts }: Stores, id: string): Promise<AsanaDraft | undefined> =>
  readDraftRecord(id, await answerOf<unknown>(drafts.get(id)));

/** Nobody could open it again, such as an asana without a name. The screen still has it. */
const expectReadable = (draft: AsanaDraft): void => {
  const reading = readDocument(draft.now.text);
  if ('fault' in reading) refuse({ code: 'not-a-document', why: reading.fault, object: draftRef(draft) });
};

export const changeDraft = async (stores: Stores, change: DraftChange): Promise<AsanaDraft | undefined> => {
  const { id } = change.do === 'keep-draft' ? change.draft : change.was;
  expectStored(await readDraft(stores, id), change.was);
  if (change.do === 'keep-draft') {
    expectReadable(change.draft);
    await answerOf(stores.drafts.put(change.draft));
    return change.draft;
  }
  await answerOf(stores.drafts.delete(id));
  return undefined;
};

export const listDrafts = async ({ drafts }: Stores): Promise<DraftList> => {
  const records = await answerOf<unknown[]>(drafts.getAll());
  return {
    drafts: records.filter(isDraft).toSorted((one, other) => Date.parse(other.changedAt) - Date.parse(one.changedAt)),
    unreadable: records.filter((record) => !isDraft(record)),
  };
};
