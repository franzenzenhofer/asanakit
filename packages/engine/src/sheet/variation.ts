import {
  applyVariation, completePose, contentHash, FormatError, isVariation, problemOf, withoutLines,
  type AnyPose, type Fault, type Locate, type Path, type PoseSpec, type Problem, type VariationSpec,
} from '../format/index.js';
import { poseFinder, type PoseFinder, type PoseSources } from './resolve.js';

/*
 * The border behind which nobody knows variations. A file is read as `AnyPose`; what comes out here is a `PoseSpec`.
 */

/** Where a pose was read, for an error that names the file and the line. */
export interface ReadFrom {
  readonly name: string;
  readonly locate: Locate;
}

const wrong = ({ name, locate }: ReadFrom, path: Path, fault: Fault): FormatError =>
  new FormatError(name, [problemOf(fault, locate(path))]);

const baseOf = ({ extends: { id } }: VariationSpec, find: PoseFinder<AnyPose>, from: ReadFrom): PoseSpec => {
  const base = find(id)?.pose;
  if (base === undefined) throw wrong(from, ['extends', 'id'], { code: 'unknown-base', base: id });
  if (isVariation(base)) throw wrong(from, ['extends', 'id'], { code: 'base-is-variation', base: id, itsBase: base.extends.id });
  return base;
};

/** The pose itself, or a variation put together with its base. Whether the base is still the one it was made for is not asked. */
export const wholePose = (pose: AnyPose, find: PoseFinder<AnyPose>, from: ReadFrom): PoseSpec =>
  (isVariation(pose) ? completePose(applyVariation(baseOf(pose, find, from), pose)) : pose);

/** The problem `base-changed`, when the variation says by hash which base it was made for and this one is another. */
export const baseChange = async ({ extends: { id, hash } }: VariationSpec, base: PoseSpec, locate: Locate): Promise<Problem[]> => {
  if (hash === undefined) return [];
  const found = await contentHash(base);
  return found === hash ? [] : [problemOf({ code: 'base-changed', base: id, hash, found }, locate(['extends', 'hash']))];
};

export interface ResolvedVariation {
  readonly pose: PoseSpec;
  /** `base-changed`, or nothing. The pose is put together with the base that was found; the caller decides what that is worth. */
  readonly problems: readonly Problem[];
}

/**
 * A variation that stands alone, put together with its base from these poses. It must say by hash which exact base it
 * means: only the poses of one library may leave that out, because they change together.
 */
export const resolveVariation = async (
  variation: VariationSpec, sources: PoseSources<AnyPose>, from: ReadFrom = { name: variation.id, locate: withoutLines },
): Promise<ResolvedVariation> => {
  const find = poseFinder([], sources);
  const base = baseOf(variation, find, from);
  if (variation.extends.hash === undefined) {
    throw wrong(from, ['extends'], { code: 'base-not-pinned', base: base.id, found: await contentHash(base) });
  }
  return { pose: wholePose(variation, find, from), problems: await baseChange(variation, base, from.locate) };
};
