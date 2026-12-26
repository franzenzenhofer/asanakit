/**
 * The bundled library, read, checked and hashed. This is what it is in Node, for the tests. Reading takes a phone seconds, so
 * no browser does it: `vite-plugin-library.ts` puts the result into the app in place of this module, and a test compares the two.
 */
import { files } from '@franzenzenhofer/asanakit-library';
import revisions from '@franzenzenhofer/asanakit-library/revisions/index.json' with { type: 'json' };
import {
  contentHash, isVariation, packSheet, readLibrary, type ContentHash, type PoseSpec, type SheetSpecInput, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';

/** A pose with its content hash, so that nobody has to compute it again. */
export interface HashedPose {
  readonly pose: PoseSpec;
  readonly hash: ContentHash;
}

const library = await readLibrary(files, 'the bundled library');

/** Every asana, whole. */
export const poses: readonly HashedPose[] =
  await Promise.all([...library.poses.values()].map(async (pose) => ({ pose, hash: await contentHash(pose) })));

/** Those that are written as a variation of another one, as they are written. */
export const variations: readonly VariationSpec[] = [...library.posesAsWritten.values()].filter(isVariation);

/** Every sheet, with its asanas pinned by their hashes. */
export const sheets: readonly SheetSpecInput[] =
  await Promise.all([...library.sheets.values()].map((sheet) => packSheet(sheet, 'pins', library)));

const present = new Set<string>(poses.map(({ hash }) => hash));

/** By the id of an asana the hashes of the drawings that the Library had of it before the present one, oldest first. Most have none. */
export const earlierHashes: Readonly<Record<string, readonly string[] | undefined>> = Object.fromEntries(
  Object.entries(revisions).map(([id, hashes]) => [id, hashes.filter((hash) => !present.has(hash))] as const).filter(([, hashes]) => hashes.length > 0));
