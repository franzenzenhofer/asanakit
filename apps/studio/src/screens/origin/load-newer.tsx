import type { DocumentKind } from '../../engine/documents.js';
import { newerIn, type FindOwn, type NewerDrawing } from '../../engine/newer.js';
import { picturedNewer, type ShownNewer } from '../../engine/take-newer.js';
import { siteVersions } from '../../engine/versions.js';
import { isDeclined } from '../../remix/pins.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import { findObject } from '../sheet/load-sheet.js';

interface Newer {
  readonly own: StoredObject;
  readonly drawings: readonly NewerDrawing[];
}

/** One that cannot be read has no newer drawing. Its own page says what is wrong with it. */
const findOwn: FindOwn = async (id) => {
  const own = await answerFrom(async () => (await objectStore()).read('pose', id));
  return 'value' in own ? own.value : undefined;
};

/** What was received stays as it came, and the Library is always the present one. So only what the teacher made is asked about. */
const newerOf = async (kind: DocumentKind, id: string): Promise<Newer | 'not-own' | undefined> => {
  const found = await findObject(kind, id);
  if (found === undefined) return undefined;
  return found.origin === 'made-here' ? { own: found.source, drawings: await newerIn(found.source, findOwn) } : 'not-own';
};

/** The names of what has a newer drawing that the teacher has not said no to. */
export const newerNamesLoader = (kind: DocumentKind, id: string) => async (): Promise<readonly string[]> => {
  const newer = await newerOf(kind, id);
  if (newer === undefined || newer === 'not-own') return [];
  return newer.drawings.filter((drawing) => !isDeclined(newer.own, drawing)).map(({ from }) => from);
};

export interface Reviewed extends ShownNewer {
  readonly drawing: NewerDrawing;
  readonly isKept: boolean;
}

export interface Review {
  readonly own: StoredObject;
  readonly reviewed: readonly Reviewed[];
}

/** Every newer drawing beside the old one, which may have to be fetched. */
export const reviewLoader = (kind: DocumentKind, id: string) => async (): Promise<Review | 'not-own' | undefined> => {
  const newer = await newerOf(kind, id);
  if (newer === undefined || newer === 'not-own') return newer;
  const { own, drawings } = newer;
  const reviewed: Reviewed[] = [];
  // One after the other: the first one fetches for all.
  for (const drawing of drawings) reviewed.push({ drawing, isKept: isDeclined(own, drawing), ...await picturedNewer(own, drawing, siteVersions) });
  return { own, reviewed };
};
