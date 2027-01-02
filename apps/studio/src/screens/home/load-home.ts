import { checkedDocument, type DocumentKind } from '../../engine/documents.js';
import { listWork } from '../../engine/listed-work.js';
import type { FigureView } from '../../engine/render.js';
import { draftPlace } from '../../remix/find-draft.js';
import { formatRoute, type KnownRoute } from '../../router.js';
import { lastBackup } from '../../store/backup.js';
import { backupState, type BackupState } from '../../store/backup-age.js';
import type { AsanaDraft } from '../../store/draft-record.js';
import type { ObjectStore } from '../../store/objects.js';
import { lastOpenedFirst, openedTimes } from '../../store/recent.js';
import type { StoredObject, UnreadableObject } from '../../store/record.js';
import type { Work } from '../my-work/cover.js';
import { draftPageOf } from '../object-route.js';

export interface ListedDraft {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  /** The asana as it is now. */
  readonly view: FigureView;
}

export interface HomeWork {
  /** The sheets that were opened last. */
  readonly sheets: readonly Work[];
  /** All of them: nothing else leads to one. */
  readonly drafts: readonly ListedDraft[];
  /** What there is more of than stands here. */
  readonly kinds: ReadonlySet<DocumentKind>;
  readonly unreadable: readonly UnreadableObject[];
  /** Missing when there is nothing that a backup could hold. */
  readonly backup: BackupState | undefined;
}

const MOST_SHEETS = 3;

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
  const { id, name } = draft;
  const { pose } = listWork(draft.now);
  if (pose === undefined) throw new Error(`the draft "${id}" is no asana`);
  return { id, name, href: formatRoute(pageNow(draft, objects)), view: { pose, ground: 'page' } };
};

export const loadHome = async (store: ObjectStore): Promise<HomeWork> => {
  const [{ objects, unreadable, drafts }, times, backedUp] = await Promise.all([store.work(), openedTimes(), lastBackup()]);
  const isNothing = [objects, unreadable, drafts.drafts, drafts.unreadable].every(({ length }) => length === 0);
  return {
    sheets: lastOpenedFirst(objects.filter(({ kind }) => kind === 'sheet'), times).slice(0, MOST_SHEETS).map((sheet) => listWork(sheet)),
    drafts: drafts.drafts.map(listDraft(objects)),
    kinds: new Set(objects.map(({ kind }) => kind)),
    unreadable,
    backup: isNothing ? undefined : backupState(objects, backedUp, new Date()),
  };
};
