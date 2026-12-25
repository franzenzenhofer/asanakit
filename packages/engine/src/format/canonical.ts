import { normalizeJoint } from '../core/joints.js';
import type { BoneId } from '../core/types.js';
import { canonicalJson } from './canonical-json.js';
import { isExtension, isMap } from './extensions.js';
import { roundedForFile } from './numbers.js';
import { poseSchema, type EmbeddedPoseInput, type PoseSpecInput } from './schema.js';
import { sheetSchema, type SheetSpecInput } from './sheet.js';
import { writtenForm } from './written-form.js';

/*
 * The canonical form of a document: one text for one content, however the document was written down. The steps are
 * those of docs/spec/format-v3.md, section 12. Rounding and leaving out defaults is `writtenForm`, the same for a file
 * and for a hash; it takes the defaults from the schema. A key the schema does not have is an error there, so nothing
 * is ever left out of a hash in silence.
 */

/** `sha256:` and 64 lowercase hexadecimal digits: which exact content a document has. */
export type ContentHash = `sha256:${string}`;

/** An entry of a sheet that names the exact pose instead of carrying it. */
export interface PosePin {
  readonly id: string;
  readonly hash: ContentHash;
}

/** A sheet whose poses are carried or pinned, in any mixture. */
export type HashableSheet = Omit<SheetSpecInput, 'poses'> & {
  readonly poses?: readonly (EmbeddedPoseInput | PosePin)[] | undefined;
};

/** What a document tells about its past. The hash is about content. */
const HISTORY: ReadonlySet<string> = new Set(['derivedFrom', 'updated', 'by', 'review']);

/** The document without history and `x-` keys at every level, and with one way to write an accented letter. */
const contentOf = <T>(value: T): T => {
  if (typeof value === 'string') return value.normalize('NFC') as T;
  if (Array.isArray(value)) return value.map(contentOf) as T;
  if (!isMap(value)) return value;
  const content = Object.entries(value).filter(([key]) => !isExtension(key) && !HISTORY.has(key));
  return Object.fromEntries(content.map(([key, item]) => [key, contentOf(item)])) as T;
};

type Joints = NonNullable<NonNullable<PoseSpecInput['figure']>['joints']>;

/** Rounded first: a trace of a turn that a file would hold as 0 is a joint at rest, and that needs no entry. */
const jointsInOneSpelling = (joints: Joints): Joints =>
  Object.fromEntries((Object.entries(joints) as [BoneId, Joints[BoneId]][]).flatMap(([bone, value = 0]) => {
    const turns = Object.entries<number>({ ...normalizeJoint(value) }).filter(([, angle]) => roundedForFile(angle) !== 0);
    return turns.length === 0 ? [] : [[bone, Object.fromEntries(turns)]];
  }));

export const canonicalPose = (pose: PoseSpecInput): string => {
  const { figure, ...rest } = contentOf(pose);
  const joints = jointsInOneSpelling(figure?.joints ?? {});
  return canonicalJson(writtenForm(poseSchema, { ...rest, figure: { ...figure, joints } }));
};

/** The poses of a sheet count as pins. Making them needs the hashes of the poses, so the caller brings them. */
export const canonicalSheet = (sheet: HashableSheet, pins: readonly PosePin[]): string => {
  const content = writtenForm(sheetSchema, contentOf({ ...sheet, poses: undefined }));
  const poses = pins.map(({ id, hash }) => ({ id, hash })).sort((a, b) => (a.id < b.id ? -1 : 1));
  return canonicalJson({ ...(content as object), ...(poses.length === 0 ? {} : { poses }) });
};
