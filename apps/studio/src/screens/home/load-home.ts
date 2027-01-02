import { checkedDocument } from '../../engine/documents.js';
import { listWork } from '../../engine/listed-work.js';
import type { FigureView } from '../../engine/render.js';
import { draftPlace } from '../../remix/find-draft.js';
import { formatRoute, type KnownRoute } from '../../router.js';
import type { BackupState } from '../../store/backup-age.js';
import type { AsanaDraft } from '../../store/draft-record.js';
import type { ObjectStore } from '../../store/objects.js';
import { openedTimes } from '../../store/recent.js';
import type { StoredObject, UnreadableObject } from '../../store/record.js';
import { backupOf } from '../my-work/backup-state.js';
import type { Work } from '../my-work/cover.js';
import { draftPageOf } from '../object-route.js';
import { touched } from './touched.js';

export interface ListedDraft {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  readonly changedAt: string;
  /** The asana as it is now. */
  readonly view: FigureView;
}

/** What the one card shows. Without it, it is the first series. */
export type FirstCard = { readonly work: Work } | { readonly draft: ListedDraft };

export interface HomeWork {
  readonly first: FirstCard | undefined;
  /** What else waits to be finished: nothing but this list and the page of its asana leads to one. */
  readonly drafts: readonly ListedDraft[];
  /** All the others, the last touched first. */
  readonly sheets: readonly Work[];
  readonly unreadable: readonly UnreadableObject[];
  /** Missing when there is nothing that a backup could hold. */
  readonly backup: BackupState | undefined;
}

/**
 * The steps of its sheet may have been moved since the draft was begun. When its step is gone, or the whole sheet, it goes on as an
 * asana of its own, under the id of the draft: the page of its original can have another draft.
 */
const pageNow = ({ id, source }: AsanaDraft, objects: readonly StoredObject[]): KnownRoute => {
  const { at } = source;
  if (at === undefined) return draftPageOf(source);
  const sheet = objects.find((one) => one.kind === 'sheet' && one.id === at.sheet);
  const document = sheet && checkedDocument(sheet.text);
  const place = document?.kind === 'sheet' ? draftPlace({ id: source.id, at }, document.sections) : undefined;
  return place === undefined ? { page: 'asana-editor', id } : draftPageOf({ id: source.id, at: { ...at, place } });
};

const listDraft = (objects: readonly StoredObject[]) => (draft: AsanaDraft): ListedDraft => {
  const { id, name, changedAt } = draft;
  const { pose } = listWork(draft.now);
  if (pose === undefined) throw new Error(`the draft "${id}" is no asana`);
  return { id, name, changedAt, href: formatRoute(pageNow(draft, objects)), view: { pose } };
};

export const loadHome = async (store: ObjectStore): Promise<HomeWork> => {
  const [work, times] = await Promise.all([store.work(), openedTimes()]);
  const { objects, unreadable, drafts } = work;
  const { last, sheets, drafts: waiting } = touched(objects.filter(({ kind }) => kind === 'sheet'), drafts.drafts, times);
  const listed = listDraft(objects);
  return {
    first: last && (last.kind === 'sheet' ? { work: listWork(last.sheet) } : { draft: listed(last.draft) }),
    drafts: waiting.map(listed),
    sheets: sheets.map((sheet) => listWork(sheet)),
    unreadable,
    backup: await backupOf(work),
  };
};
