import { isExtension, isMap } from './extensions.js';

/** What a document tells about its past. It is no content: no hash counts it, and no variation takes it from its base. */
const HISTORY_FIELDS = ['derivedFrom', 'updated', 'by', 'review'] as const;

/** The fields of a document that are history and no content. */
export type HistoryField = (typeof HISTORY_FIELDS)[number];

const HISTORY: ReadonlySet<string> = new Set(HISTORY_FIELDS);

/** The document without what it tells about itself as a whole. The sections and the poses of a sheet keep their own history. */
export const withoutHistory = <T extends object>(document: T): T =>
  Object.fromEntries(Object.entries(document).filter(([key]) => !HISTORY.has(key))) as T;

/** The document without its history and without the `x-` keys of other programs, at every level. */
export const contentOf = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(contentOf) as T;
  if (!isMap(value)) return value;
  const content = Object.entries(value).filter(([key]) => !isExtension(key) && !HISTORY.has(key));
  return Object.fromEntries(content.map(([key, item]) => [key, contentOf(item)])) as T;
};
