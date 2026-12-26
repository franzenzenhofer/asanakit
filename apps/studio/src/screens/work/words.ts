/** Sentences about work that is open for changes: an asana, a sheet or a collection. */
import type { DocumentKind } from '../../engine/documents.js';
import type { StoreFault } from '../../store/faults.js';
import type { SessionState } from '../../store/session.js';
import { faultWords, kindWord, nameOf } from '../words.js';

/** For a copy that looks like its original. */
export const madeWords = (kind: DocumentKind): string => `This ${kindWord(kind)} is yours now, and you find it in My work. The original stays as it is.`;

const NOT_STORED = 'Your last changes are only on this page, not in My work.';

const reasonWords = (fault: StoreFault): string => {
  if (fault.code === 'storage-full') return 'This device has no room left for Studio. Make room, then try again.';
  if (fault.code === 'storage-failed') return `The browser did not let Studio use its storage. It says: ${fault.reason}`;
  return faultWords(fault);
};

export const unsavedWords = (fault: StoreFault): string => `${NOT_STORED} ${reasonWords(fault)}`;

const WHY_MOVED: Partial<Record<StoreFault['code'], string>> = {
  'changed-elsewhere': 'was changed in another tab',
  gone: 'was deleted in another tab',
};

const OF_ITS_OWN: Readonly<Record<DocumentKind, string>> = { pose: 'an asana of its own', sheet: 'a sheet of its own', collection: 'a collection of its own' };

type Move = NonNullable<SessionState<DocumentKind>['moved']>;

/** The other tab keeps what it did, and nothing of this one is lost. */
export const movedWords = ({ from, why }: Move, { kind, name }: { readonly kind: DocumentKind; readonly name: string }): string =>
  `'${nameOf(from)}' ${WHY_MOVED[why] ?? 'cannot be changed any more'}. Your work goes on here in ${OF_ITS_OWN[kind]}, '${name}'.`;
