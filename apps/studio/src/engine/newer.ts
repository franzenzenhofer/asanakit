/**
 * Newer drawings. A sheet and a variation say by a hash which drawing of an asana they were made with, and keep it. Here a
 * newer one is found, and nothing is changed. `take-newer.ts` shows it and takes it.
 */
import {
  carriedPoses, contentHash, isPin, isVariation, parseAuthoredPose, serializePose, usedPoseIds, type AnyPose, type ContentHash,
  type PoseEntryInput, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import { checkedDocument } from './documents.js';
import { withWholeVariations, type FindText } from './identity.js';
import { libraryAsana, libraryPose } from './library.js';
import { earlierHashes } from './read-library.js';
import { readWork, type Source } from './work.js';

/** An asana as it is now, with the hashes of what it was. */
export interface Present extends Source {
  readonly hash: ContentHash;
  readonly earlierHashes: readonly string[];
}

/** Looks for an asana of the teacher. */
export type FindOwn = (id: string) => Promise<Present | undefined>;

export interface NewerDrawing {
  /** The asana that was made with an older drawing: an entry of the sheet, or the variation itself. */
  readonly id: string;
  readonly name: string;
  /** Whether that asana was changed, or the one that it says the difference from. */
  readonly as: 'pose' | 'base';
  /** The name of what has a newer drawing. */
  readonly from: string;
  /** The hash of the newer one. */
  readonly hash: ContentHash;
  /** What is drawn until somebody says yes: its text, or the hash of a drawing of the Library, which has to be fetched. */
  readonly old: Source | ContentHash;
  /** What it would be. */
  readonly next: Source;
  /** The newer asana itself, as it is written. */
  readonly present: Source;
}

const inLibrary = (id: string): Present | undefined => {
  const [source, asana, earlier] = [libraryAsana(id), libraryPose(id), earlierHashes[id]];
  return source && asana && earlier && { ...source, hash: asana.hash, earlierHashes: earlier };
};

/**
 * Only a hash from the history of the asana is older. Any other one is something else: a drawing from a later Studio, or an
 * asana that somebody changed for one sheet alone.
 */
const isAfter = (hash: ContentHash) => (present: Present | undefined): present is Present =>
  present !== undefined && present.hash !== hash && present.earlierHashes.includes(hash);

const written = (source: Source): AnyPose => checkedDocument(source.text) as AnyPose;

/** What is open here was read, and no variation is read without the hash of its base. */
const hashOf = ({ extends: { hash } }: VariationSpec): ContentHash => hash as ContentHash;

const newBase = async (variation: VariationSpec, findOwn: FindOwn): Promise<Present | undefined> => {
  const { id } = variation.extends;
  // A variation says the difference from a whole asana, so what became a variation meanwhile cannot be its base.
  return [await findOwn(id), inLibrary(id)].filter(isAfter(hashOf(variation))).find((present) => !isVariation(written(present)));
};

/** The same differences, from the newer base. */
const rebased = (variation: VariationSpec, old: Source, base: Present): NewerDrawing => ({
  id: variation.id, name: variation.name, as: 'base', from: written(base).name, hash: base.hash, old, present: base,
  next: { text: serializePose({ ...variation, extends: { ...variation.extends, hash: base.hash } }), base: base.text },
});

const newerAsana = async (source: Source, findOwn: FindOwn): Promise<readonly NewerDrawing[]> => {
  const variation = written(source);
  if (!isVariation(variation)) return [];
  const base = await newBase(variation, findOwn);
  return base === undefined ? [] : [rebased(variation, source, base)];
};

/** An entry leaves out what the sheet says for all of them. */
export const alone = <Entry extends object>(entry: Entry): Entry & { readonly asanakit: 3; readonly kind: 'pose' } => ({ ...entry, asanakit: 3, kind: 'pose' });

const replaced = (name: string, id: string, old: NewerDrawing['old'], present: Present): NewerDrawing => {
  const { text, base, hash } = present;
  const next = { text, ...(base === undefined ? {} : { base }) };
  return { id, name, as: 'pose', from: name, hash, old, next, present: next };
};

interface Entry {
  /** As the sheet has it, and written out. A pin is the same in both. */
  readonly entry: PoseEntryInput;
  readonly whole: PoseEntryInput;
}

interface Around {
  readonly findOwn: FindOwn;
  /** By their hashes the texts of the asanas that the variations of the sheet say the difference from. */
  readonly bases: ReadonlyMap<ContentHash, string>;
  /** By their ids the hashes of the asanas that the sheet carries. */
  readonly carried: ReadonlyMap<string, ContentHash>;
}

const newerEntry = async ({ entry, whole }: Entry, { findOwn, bases, carried }: Around): Promise<NewerDrawing | undefined> => {
  const { id } = entry;
  if (isPin(entry) || isPin(whole)) {
    // `receive` and the store take no sheet with a pin that has no hash.
    const hash = (entry as { readonly hash: ContentHash }).hash;
    const present = inLibrary(id);
    return isAfter(hash)(present) ? replaced(written(present).name, id, hash, present) : undefined;
  }
  const { name } = whole;
  const changed = [await findOwn(id), inLibrary(id)].find(isAfter(carried.get(id) as ContentHash));
  const variation = isVariation(entry) ? alone(entry) : undefined;
  const base = variation && bases.get(hashOf(variation));
  const old = { text: serializePose(variation ?? alone(whole)), ...(base === undefined ? {} : { base }) };
  if (changed !== undefined) return replaced(name, id, old, changed);
  // A base that the sheet carries is an entry of its own, and that one is asked about.
  if (variation === undefined || carried.get(variation.extends.id) === hashOf(variation)) return undefined;
  const present = await newBase(variation, findOwn);
  return present && rebased(variation, old, present);
};

const newerInSheet = async (source: Source, findOwn: FindOwn): Promise<readonly NewerDrawing[]> => {
  const { document } = await readWork('sheet', source);
  const texts = (source.bases ?? []).map((text): FindText => () => Promise.resolve(text));
  const read = await withWholeVariations(document, texts);
  if ('fault' in read) throw new Error(`the sheet "${document.id}" is not whole: ${read.fault.code}`);
  const [entries, whole, used] = [document.poses ?? [], read.sheet.poses as readonly PoseEntryInput[], new Set(usedPoseIds(document))];
  const poseOf = carriedPoses(read.sheet);
  const carried = new Map(await Promise.all(whole.flatMap(({ id }) => {
    const pose = poseOf(id);
    return pose === undefined ? [] : [contentHash(pose).then((hash) => [id, hash] as const)];
  })));
  const bases = new Map(await Promise.all(read.bases.map(async (text) => [await contentHash(parseAuthoredPose(text)), text] as const)));
  const around = { findOwn, bases, carried };
  const found = await Promise.all(entries.flatMap((entry, index) => (used.has(entry.id) ? [newerEntry({ entry, whole: whole[index] as PoseEntryInput }, around)] : [])));
  return found.filter((newer) => newer !== undefined);
};

/** Every newer drawing for an asana or a sheet of the teacher, one at most for each asana in it. The Library and the teacher's own asanas count alike. */
export const newerIn = (source: Source, findOwn: FindOwn): Promise<readonly NewerDrawing[]> =>
  (checkedDocument(source.text).kind === 'sheet' ? newerInSheet(source, findOwn) : newerAsana(source, findOwn));
