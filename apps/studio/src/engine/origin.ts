/** Where an asana or a sheet comes from. The whole trail is in its own text, so it can be read when none of its parents is here. */
import { contentHash, parseAuthoredPose, type ContentHash, type Origin } from '@franzenzenhofer/asanakit-engine';
import { checkedDocument } from './documents.js';
import { listWork, type ListedWork } from './listed-work.js';
import { readWork, type Source } from './work.js';

/** Something that this one was made from, at once or by way of others. */
export interface Ancestor extends Pick<Origin, 'id' | 'name'> {
  readonly by?: string | undefined;
}

const writtenTrail = (text: string): readonly Origin[] => checkedDocument(text).derivedFrom ?? [];

/**
 * The nearest parent first. A variation names its base in a field of its own and not always in the trail, so the base is
 * put at the end: every variation of a variation has the same one.
 */
export const trailOf = ({ text, base }: Source): readonly Ancestor[] => {
  const trail = writtenTrail(text);
  if (base === undefined) return trail;
  const { id, name, by, derivedFrom } = parseAuthoredPose(base);
  return trail.some((parent) => parent.id === id) ? trail : [...trail, { id, name, by }, ...(derivedFrom ?? [])];
};

/** Looks for exactly the version that this entry names by its hash. */
export type FindVersion = (parent: Origin) => Promise<Source | undefined>;

/**
 * What "the original" means. For a variation it is the asana it says the difference from, which it always brings along. For
 * a sheet, or an asana that is written whole, it is the nearest parent, and undefined when nobody here has that version.
 */
export const originalOf = async ({ text, base }: Source, find: FindVersion): Promise<Source | undefined> => {
  if (base !== undefined) return { text: base };
  const [parent] = writtenTrail(text);
  return parent && find(parent);
};

/** An asana that is compared, with the hash of what it shows. The text of an original comes without one. */
export const picturedAsana = async ({ text, base }: Source): Promise<ListedWork<Source & { readonly hash: ContentHash }>> => {
  const source = { text, ...(base === undefined ? {} : { base }) };
  return listWork({ ...source, hash: await contentHash((await readWork('pose', source)).document) });
};
