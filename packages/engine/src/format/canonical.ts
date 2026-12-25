import { normalizeJoint } from '../core/joints.js';
import type { BoneId } from '../core/types.js';
import { canonicalJson } from './canonical-json.js';
import { extensionsOf, isExtension, isMap } from './extensions.js';
import type { ContentHash } from './hash.js';
import { contentOf } from './history.js';
import { roundedForFile } from './numbers.js';
import { poseSchema, type EmbeddedPoseInput, type PoseSpecInput } from './schema.js';
import { sheetSchema, type SheetSpecInput } from './sheet.js';
import { requireWhole } from './variation.js';
import { writtenForm, type Written } from './written-form.js';

/*
 * The canonical form of a document: one text for one content, however the document was written down. The steps are
 * those of docs/spec/format-v3.md, section 12. Rounding and leaving out defaults is `writtenForm`, the same for a file
 * and for a hash; it takes the defaults from the schema. A key the schema does not have is an error there, so nothing
 * is ever left out of a hash in silence.
 */

/** An entry of a sheet that names the exact pose instead of carrying it. */
export interface PosePin {
  readonly id: string;
  readonly hash: ContentHash;
}

/** A sheet whose poses are carried or pinned, in any mixture. */
export type HashableSheet = Omit<SheetSpecInput, 'poses'> & {
  readonly poses?: readonly (EmbeddedPoseInput | PosePin)[] | undefined;
};

/** With one way to write an accented letter. */
const inOneSpelling = <T>(value: T): T => {
  if (typeof value === 'string') return value.normalize('NFC') as T;
  if (Array.isArray(value)) return value.map(inOneSpelling) as T;
  return (isMap(value) ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, inOneSpelling(item)])) : value) as T;
};

type Joints = NonNullable<NonNullable<PoseSpecInput['figure']>['joints']>;

/** Rounded first: a trace of a turn that a file would hold as 0 is a joint at rest, and that needs no entry. What other programs keep here stays. */
const jointsInOneSpelling = (joints: Joints): Joints =>
  Object.fromEntries((Object.entries(joints) as [BoneId, Joints[BoneId]][]).flatMap(([bone, value = 0]) => {
    if (isExtension(bone)) return [[bone, value]];
    const turns = Object.entries<number>({ ...normalizeJoint(value) }).filter(([, angle]) => roundedForFile(angle) !== 0);
    const entry = { ...Object.fromEntries(turns), ...extensionsOf(value) };
    return Object.keys(entry).length === 0 ? [] : [[bone, entry]];
  }));

/** The written form of a pose, with one spelling for what a file can say in several ways. */
export const poseInOneSpelling = (pose: PoseSpecInput): Written => {
  const { figure, ...rest } = inOneSpelling(pose);
  const joints = jointsInOneSpelling(figure?.joints ?? {});
  return writtenForm(poseSchema, { ...rest, figure: { ...figure, joints } });
};

/** Of a whole pose: what a variation shows depends on its base, so it is put together with that one first. */
export const canonicalPose = (pose: PoseSpecInput): string => {
  requireWhole(pose, 'a hash');
  return canonicalJson(poseInOneSpelling(contentOf(pose)));
};

/** The poses of a sheet count as pins. Making them needs the hashes of the poses, so the caller brings them. */
export const canonicalSheet = (sheet: HashableSheet, pins: readonly PosePin[]): string => {
  const content = writtenForm(sheetSchema, inOneSpelling(contentOf({ ...sheet, poses: undefined })));
  const poses = pins.map(({ id, hash }) => ({ id, hash })).sort((a, b) => (a.id < b.id ? -1 : 1));
  return canonicalJson({ ...(content as object), ...(poses.length === 0 ? {} : { poses }) });
};
