import {
  applyVariation, completePose, FormatError, problemOf, withoutLines, type AnyPose, type Locate, type PoseSpec, type Problem, type VariationSpec,
} from '../format/index.js';
import { lookUpExact, type Look } from './look-up.js';
import type { PoseSources } from './resolve.js';

/*
 * The border behind which nobody knows variations. A file is read as `AnyPose`; what comes out here is a `PoseSpec`.
 */

/** Where a pose was read, for an error that names the file and the line. */
export interface ReadFrom {
  readonly name: string;
  readonly locate: Locate;
}

const problemIn = (look: Extract<Look, { readonly fault: unknown }>, { locate }: ReadFrom): Problem =>
  problemOf(look.fault, locate(['extends', ...look.at]));

/** The variation put together with the base that was looked up for it. */
export const withBase = (variation: VariationSpec, look: Look | undefined, from: ReadFrom): PoseSpec => {
  if (look === undefined) throw new Error(`nobody has looked for the base of "${variation.id}"`);
  if ('fault' in look) throw new FormatError(from.name, [problemIn(look, from)]);
  return completePose(applyVariation(look.pose, variation));
};

/** Where the base of a variation is looked for. */
export interface BaseSources extends PoseSources<AnyPose> {
  /** Other versions of the poses, whole, such as the drawings from before a change. They count only by their hash. */
  readonly versions?: readonly PoseSpec[];
}

/**
 * A variation that stands alone, put together with its base from these poses. It must say by hash which exact base it
 * means: only the poses of one library may leave that out, because they change together. The hash decides, whoever has the pose.
 * When nobody has a base with this hash, that is an error: with another drawing of it the variation would be another asana.
 */
export const resolveVariation = async (
  variation: VariationSpec, { own, library, versions = [] }: BaseSources, from: ReadFrom = { name: variation.id, locate: withoutLines },
): Promise<PoseSpec> => {
  const { id, hash } = variation.extends;
  const poses = [own?.get(id), library?.get(id), ...versions.filter((pose) => pose.id === id)].filter((pose) => pose !== undefined);
  return withBase(variation, await lookUpExact({ as: 'base', id, hash, path: ['extends'] }, poses), from);
};
