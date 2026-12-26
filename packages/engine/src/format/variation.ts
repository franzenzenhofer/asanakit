import type { z } from 'zod';
import { hashSchema } from './hash.js';
import { idSchema } from './id.js';
import { bare } from './schema-walk.js';
import {
  aimDirection, BONES_ONCE, byBone, checkBones, embeddedHeading, figureSchema, jointValue, poseSchema, type PoseSpec, type PoseSpecInput,
} from './schema.js';
import { strictMap } from './strict.js';

/*
 * A variation: a pose that names a base and says only what differs from it. Its schema is made from the one of a pose,
 * so a new field needs no change here. No field of it has a default: what a variation leaves out comes from the base,
 * and a written default, such as `camera: front`, is a change like any other.
 */

type Bare<Field> = Field extends z.ZodOptional<infer Inner> | z.ZodDefault<infer Inner> | z.ZodPrefault<infer Inner> ? Bare<Inner> : Field;
type Override<Field> = Bare<Field> extends z.ZodType ? z.ZodOptional<z.ZodNullable<Bare<Field>>> : never;

/** May be left out, and `null` takes away what the base has. */
const removable = <Field extends z.ZodType>(field: Field): z.ZodOptional<z.ZodNullable<Field>> => field.nullable().optional();

const overrides = <Shape extends z.core.$ZodShape>(shape: Shape): { [Key in keyof Shape]: Override<Shape[Key]> } =>
  Object.fromEntries(Object.entries(shape).map(([key, field]) => [key, removable(bare(field) as z.ZodType)])) as
    { [Key in keyof Shape]: Override<Shape[Key]> };

const { asanakit, kind, id, name, ...others } = poseSchema.shape;

// Here and below, a key that is given again keeps its place: a variation is written in the order of a pose.
const figureOverrides = strictMap({
  ...overrides(figureSchema.shape),
  root: removable(strictMap(overrides(figureSchema.shape.root.unwrap().shape))),
  joints: removable(byBone(jointValue.nullable())),
  aim: removable(byBone(aimDirection.nullable())),
}).superRefine(checkBones).meta(BONES_ONCE);

const baseSchema = strictMap({
  id: idSchema.describe('The pose this one is a variation of. It must be a whole pose.'),
  hash: hashSchema.optional().describe('The exact content of the base. Only poses of one library may leave it out.'),
});

export const variationSchema = strictMap({
  asanakit, kind, id, name,
  extends: baseSchema,
  ...overrides(others),
  figure: removable(figureOverrides),
  muscles: removable(strictMap(overrides(others.muscles.unwrap().shape))),
});

/** A variation as it may stand inside a sheet, without version and kind like a whole pose there. */
export const embeddedVariationSchema = strictMap({ ...variationSchema.shape, ...embeddedHeading });

/** What a variation says, as it was written: nothing is filled in, and `null` takes a value of the base away. */
export type VariationSpec = z.input<typeof variationSchema>;

/** A pose as its file says it. Everything that solves, draws, checks or lists poses takes a whole one, a `PoseSpec`. */
export type AnyPose = PoseSpec | VariationSpec;

/** The same inside a sheet. */
export type EmbeddedVariationInput = z.input<typeof embeddedVariationSchema>;

export const isVariation = (pose: object): pose is VariationSpec => 'extends' in pose && pose.extends !== undefined;

/** For what makes sense for a whole pose only. The types say the same; this is for a program without them. */
export const requireWhole = (pose: PoseSpecInput, what: string): void => {
  if (!isVariation(pose)) return;
  throw new Error(`the pose "${pose.id}" is a variation, and ${what} needs a whole pose: put it together with its base first, with applyVariation`);
};

