import {
  applyVariation, completePose, FormatError, problemOf, withoutLines, type AnyPose, type Locate, type PoseSpec, type Problem, type VariationSpec,
} from '../format/index.js';
import { lookUpById, lookUpExact, type Look, type Reference } from './look-up.js';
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

export interface ResolvedVariation {
  readonly pose: PoseSpec;
  /** `base-changed`, or nothing. The pose is put together with the base that was found; the caller decides what that is worth. */
  readonly problems: readonly Problem[];
}

/**
 * A variation that stands alone, put together with its base from these poses. It must say by hash which exact base it
 * means: only the poses of one library may leave that out, because they change together. The hash decides, whoever has the pose.
 */
export const resolveVariation = async (
  variation: VariationSpec, { own, library }: PoseSources<AnyPose>, from: ReadFrom = { name: variation.id, locate: withoutLines },
): Promise<ResolvedVariation> => {
  const { id, hash } = variation.extends;
  const reference: Reference = { as: 'base', id, hash, path: ['extends'] };
  const poses = [own?.get(id), library?.get(id)].filter((pose) => pose !== undefined);
  const look = await lookUpExact(reference, poses);
  if ('fault' in look && look.fault.code === 'base-changed') {
    return { pose: withBase(variation, lookUpById(reference, poses), from), problems: [problemIn(look, from)] };
  }
  return { pose: withBase(variation, look, from), problems: [] };
};
