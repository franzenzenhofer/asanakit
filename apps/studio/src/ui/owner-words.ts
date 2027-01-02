/** Whose something is, in words. No other place of the Studio says it. */
import { YOUR_COPY } from '../remix/copy.js';

export interface Owned {
  readonly kind: string;
  readonly origin: 'library' | 'made-here' | 'received';
  readonly name: string;
  /** The name of what it was made from. */
  readonly from?: string | undefined;
}

/** A draft is nobody's asana yet. */
export type Marked = Owned | 'draft';

/** `short` is for tiles and small rows, and `page` for the page of the thing itself, which shows what it is. */
export type MarkForm = 'full' | 'short' | 'page';

const OWN: Readonly<Record<string, string>> = { pose: 'Your variation', sheet: 'Your sheet', collection: 'Your collection' };

/** A copy of a copy is one of the same series. A title that says it already is not said again. */
const ownWords = ({ kind, name, from }: Owned): string | undefined => {
  if (kind !== 'sheet' || from === undefined || name.startsWith(YOUR_COPY)) return OWN[kind];
  return from.startsWith(YOUR_COPY) ? from : `${YOUR_COPY}${from}`;
};

/** Undefined for what belongs to the Library. */
export const ownerWords = (marked: Marked, form: MarkForm): string | undefined => {
  if (marked === 'draft') return 'Not finished';
  if (marked.origin === 'library') return undefined;
  if (marked.origin === 'received') return 'Shared with you';
  return form === 'full' ? ownWords(marked) : 'Yours';
};
