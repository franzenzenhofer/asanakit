/** A sheet and a variation are drawn as they were made, also when the library has newer drawings of their asanas. */
import { createRequire } from 'node:module';
import {
  contentHash, isVariation, missingVersions, outdatedPins, parsePose,
  type AnyPose, type ExactPin, type OutdatedPin, type PoseLibrary, type PoseSpec, type SheetSpec, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import { findRevision } from '@franzenzenhofer/asanakit-library/node';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { noteInput } from './inputs.js';

const oldDrawing = async ({ id, hash }: ExactPin): Promise<PoseSpec[]> => {
  const text = await findRevision(hash);
  if (text === undefined) return [];
  noteInput(createRequire(import.meta.url).resolve(`@franzenzenhofer/asanakit-library/${revisionPath(hash)}`));
  return [parsePose(text, `${id} ${hash}`)];
};

/**
 * The library together with the older versions this sheet names. One that was never published stays missing, and
 * `resolveSheet` then says which asana it is and on which line.
 */
export const withOldDrawings = async (library: PoseLibrary, sheet: SheetSpec): Promise<PoseLibrary> =>
  ({ ...library, versions: (await Promise.all((await missingVersions(sheet, library)).map(oldDrawing))).flat() });

/** The published version of its base that a variation names, or none. */
export const oldBase = async ({ extends: { id, hash } }: VariationSpec): Promise<PoseSpec[]> => (hash === undefined ? [] : oldDrawing({ id, hash }));

/** One message when the base of this pose has a newer drawing in the library, or none. */
export const newerBase = async (pose: AnyPose, { posesAsWritten }: Pick<PoseLibrary, 'posesAsWritten'>): Promise<string[]> => {
  const now = isVariation(pose) ? posesAsWritten.get(pose.extends.id) : undefined;
  if (!isVariation(pose) || now === undefined || isVariation(now)) return [];
  const hash = await contentHash(now);
  if (hash === pose.extends.hash) return [];
  return [`its base "${now.id}" has a newer drawing. The pose is drawn as it was made; to take the new one, write its hash: ${hash}`];
};

const newHash = async ({ id, as, pose }: OutdatedPin): Promise<string> =>
  `  ${as === 'pose' ? id : `${id}, made from ${pose.id}`}: ${await contentHash(pose)}`;

/** One message that lists every asana with a newer drawing, or none. */
export const newerDrawings = async (sheet: SheetSpec, library: PoseLibrary): Promise<string[]> => {
  const outdated = await outdatedPins(sheet, library);
  if (outdated.length === 0) return [];
  const count = outdated.length === 1 ? '1 asana has' : `${outdated.length} asanas have`;
  const intro = `${count} a newer drawing. The sheet is drawn as it was made; to take a new one, write its hash:`;
  return [[intro, ...await Promise.all(outdated.map(newHash))].join('\n')];
};
