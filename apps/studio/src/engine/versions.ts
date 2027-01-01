import {
  contentHash, missingVersions, parsePose, type ContentHash, type ExactPin, type PoseSpec, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import type { FindText } from './identity.js';
import { bundledLibrary } from './library.js';

/*
 * Drawings of the Library from before a change. A sheet says by a hash which one it was made with, and the site keeps every
 * version of the present format that was published. What cannot be had stays missing: nothing else is ever drawn in its place.
 */

interface Version {
  readonly pose: PoseSpec;
  readonly text: string;
}

/** The versions this page has fetched so far. */
export interface Versions {
  readonly poses: () => readonly PoseSpec[];
  /** The same as places to look for the base of a variation. */
  readonly places: () => readonly FindText[];
  /**
   * Fetches what the sheet names and nobody here has. It gives back what could not be reached, for which another try can help.
   * A version that the site does not know is not among them.
   */
  readonly bring: (sheet: SheetSpecInput) => Promise<readonly ExactPin[]>;
}

/** `reload` asks the site itself, whatever a cache on the way has. */
type Load = (path: string, options: { readonly cache: 'default' | 'reload' }) => Promise<Response>;

/** Only the hash proves that it is the right one: a network that asks for a password first answers with a page of its own. */
const readVersion = async (hash: ContentHash, text: string): Promise<Version | undefined> => {
  try {
    const pose = parsePose(text);
    return await contentHash(pose) === hash ? { pose, text } : undefined;
  } catch {
    return undefined;
  }
};

/** What is wrong may come from a cache, and it would come from there for ever. So the site is asked once more, and its answer takes that place. */
const fetchVersion = async (hash: ContentHash, load: Load): Promise<Version | 'unknown' | 'unreachable'> => {
  try {
    for (const cache of ['default', 'reload'] as const) {
      const response = await load(`/${revisionPath(hash)}`, { cache });
      if (response.status === 404) return 'unknown';
      const version = await readVersion(hash, await response.text());
      if (version !== undefined) return version;
    }
  } catch {
    // Not reached at all.
  }
  return 'unreachable';
};

/** Every entry counts, also one that no step names: a sheet is kept with all of them. */
const withEveryEntry = (sheet: SheetSpecInput): SheetSpecInput =>
  ({ ...sheet, sections: [{ name: '', steps: (sheet.poses ?? []).map(({ id }) => ({ pose: id })) }] });

export const createVersions = (load: Load): Versions => {
  const known = new Map<ContentHash, Version>();
  /** Asked for once: the answer cannot change while the page is open. */
  const unknown = new Set<ContentHash>();
  const poses = (): readonly PoseSpec[] => [...known.values()].map(({ pose }) => pose);

  const isReached = async ({ hash }: ExactPin): Promise<boolean> => {
    const version = await fetchVersion(hash, load);
    if (version === 'unreachable') return false;
    if (version === 'unknown') unknown.add(hash);
    else known.set(hash, version);
    return true;
  };

  return {
    poses,
    places: () => [...known.values()].map(({ text }): FindText => () => Promise.resolve(text)),
    bring: async (sheet): Promise<readonly ExactPin[]> => {
      const missing = await missingVersions(withEveryEntry(sheet), { ...bundledLibrary(), versions: poses() });
      const wanted = missing.filter(({ hash }) => !unknown.has(hash));
      const reached = await Promise.all(wanted.map(isReached));
      return wanted.filter((_, index) => reached[index] === false);
    },
  };
};

/** Those of the site this page comes from. Without the header a server may answer with the page of the app instead of a 404. */
export const siteVersions = createVersions((path, options) => fetch(path, { ...options, headers: { accept: 'application/json' } }));
