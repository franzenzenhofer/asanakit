import { parsePose, poseSchema, type PoseSpec, type PoseSpecInput, type SheetSpecInput } from '@asanakit/format/index.js';
import { uniqueId, type SavedPose } from './collection.js';
import { library } from './library.js';

type InlinePoses = SheetSpecInput['poses'];

export interface FoundPose {
  readonly from: 'inline' | 'own' | 'library';
  readonly pose: PoseSpec;
}

/**
 * The one answer to "which pose does this id mean": the sheet's inline poses,
 * then the teacher's own, then the library. Of two inline poses with one id the
 * last counts, as in the engine.
 */
export const poseResolver = (poses: InlinePoses, ownPoses: readonly SavedPose[]): ((id: string) => FoundPose | undefined) => {
  const inline = new Map((poses ?? []).map((p) => [p.id, p]));
  const own = new Map(ownPoses.map((p) => [p.id, p.yaml]));
  const known = new Map<string, FoundPose | undefined>();

  const find = (id: string): FoundPose | undefined => {
    const carried = inline.get(id);
    if (carried !== undefined) return { from: 'inline', pose: poseSchema.parse(carried) };
    const yaml = own.get(id);
    if (yaml !== undefined) return { from: 'own', pose: parsePose(yaml, id) };
    const bundled = library().byId.get(id);
    return bundled === undefined ? undefined : { from: 'library', pose: bundled.pose };
  };

  return (id) => {
    if (!known.has(id)) known.set(id, find(id));
    return known.get(id);
  };
};

/** Every pose id a step of the sheet names, once each. */
export const usedPoseIds = (sheet: SheetSpecInput): string[] =>
  [...new Set((sheet.sections ?? []).flatMap((section) => section.steps.map((step) => step.pose)))];

const embed = (sheet: SheetSpecInput, poses: readonly PoseSpecInput[]): SheetSpecInput =>
  poses.length === 0 ? sheet : { ...sheet, poses: [...(sheet.poses ?? []), ...poses] };

/** The sheet with a copy of every own pose it uses, beside all poses it already carries. */
export const bundleSheet = (sheet: SheetSpecInput, ownPoses: readonly SavedPose[]): SheetSpecInput => {
  const resolve = poseResolver(sheet.poses, ownPoses);
  return embed(sheet, usedPoseIds(sheet).flatMap((id) => {
    const found = resolve(id);
    return found?.from === 'own' ? [found.pose] : [];
  }));
};

/**
 * A sheet from outside knows nothing of this teacher's own poses. Where one of
 * them has a library id, the sheet gets the library pose inline, so it keeps
 * showing what its author saw.
 */
export const pinLibraryPoses = (sheet: SheetSpecInput, ownPoses: readonly SavedPose[]): SheetSpecInput => {
  const ownIds = new Set(ownPoses.map((p) => p.id));
  const resolve = poseResolver(sheet.poses, []);
  return embed(sheet, usedPoseIds(sheet).filter((id) => ownIds.has(id)).flatMap((id) => {
    const found = resolve(id);
    return found?.from === 'library' ? [found.pose] : [];
  }));
};

/**
 * Own poses changed from `before` to `after`: the sheet gets a copy of every
 * pose its steps would no longer show, so it keeps showing what it showed.
 */
export const keepMeaning = (sheet: SheetSpecInput, before: readonly SavedPose[], after: readonly SavedPose[]): SheetSpecInput => {
  const was = poseResolver(sheet.poses, before);
  const is = poseResolver(sheet.poses, after);
  return embed(sheet, usedPoseIds(sheet).flatMap((id) => {
    const shown = was(id);
    const now = is(id);
    const same = shown === undefined || (now !== undefined && samePose(shown.pose, now.pose));
    return same ? [] : [shown.pose];
  }));
};

/** Key order carries no meaning in a pose or sheet file, so it must not make two documents different. */
export const canonical = (document: unknown): string =>
  JSON.stringify(document, (_key, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value);

const samePose = (a: PoseSpec, b: PoseSpec): boolean => canonical(a) === canonical(b);

/** The id under which the sheet already shows exactly this pose, if there is one. */
const idInSheet = (sheet: SheetSpecInput, picked: PoseSpec, ownPoses: readonly SavedPose[]): string | undefined => {
  const resolve = poseResolver(sheet.poses, ownPoses);
  return [picked.id, ...(sheet.poses ?? []).map((p) => p.id)].find((id) => {
    const found = resolve(id);
    return found !== undefined && samePose({ ...found.pose, id: picked.id }, picked);
  });
};

/**
 * Make a picked pose available in the sheet and say under which id. When its id
 * already means another pose there, it comes in as a copy under a free id.
 */
export const placePose = (
  sheet: SheetSpecInput, picked: PoseSpec, ownPoses: readonly SavedPose[],
): { readonly sheet: SheetSpecInput; readonly id: string } => {
  const present = idInSheet(sheet, picked, ownPoses);
  if (present !== undefined) return { sheet, id: present };
  const id = uniqueId(picked.id, new Set([...(sheet.poses ?? []).map((p) => p.id), ...usedPoseIds(sheet)]));
  return { sheet: embed(sheet, [{ ...picked, id }]), id };
};

/** An own pose whose text cannot be read is certainly not a pose in the sheet. */
const carriesOwn = (sheet: SheetSpecInput, saved: SavedPose): boolean => {
  try {
    return idInSheet(sheet, parsePose(saved.yaml, saved.id), []) !== undefined;
  } catch {
    return false;
  }
};

/** What the teacher should know when one id stands for different poses. */
export const poseNotes = (sheet: SheetSpecInput, ownPoses: readonly SavedPose[]): string[] => {
  const resolve = poseResolver(sheet.poses, ownPoses);
  return usedPoseIds(sheet).flatMap((id) => {
    const found = resolve(id);
    if (found?.from !== 'inline') return [];
    const { pose } = found;
    const twins = (sheet.poses ?? []).filter((p) => p.id === id);
    const own = ownPoses.find((p) => p.id === id);
    return [
      ...(twins.every((p) => samePose(poseSchema.parse(p), pose))
        ? [] : [`This sheet carries different poses under the id "${id}". It shows the last one, "${pose.name}".`]),
      ...(own === undefined || carriesOwn(sheet, own)
        ? [] : [`This sheet has its own copy of "${pose.name}". "${own.name}" in My poses is different. To use that one, add it to the sheet.`]),
    ];
  });
};
