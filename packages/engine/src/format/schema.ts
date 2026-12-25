import { z } from 'zod';
import { CAMERA_PRESET_IDS } from '../core/camera.js';
import { BONE_IDS, LANDMARK_IDS, type BoneId } from '../core/types.js';
import { dateSchema } from './date.js';
import { expectationSchema } from './expect.js';
import { idSchema } from './id.js';
import { isAtPole, SMALLEST_SIZE } from './numbers.js';
import { derivedFromSchema } from './origin.js';
import { contradiction, strictMap } from './strict.js';
import { referenceSchema, reviewSchema } from './teacher.js';
import { FORMAT_VERSION } from './version.js';
import { BODY_SIDES, BREATHS, DRISHTI_IDS, MUSCLE_IDS, RECOMMENDED_FAMILIES, STEP_SIDES } from './vocabulary.js';

/** How every document begins: the version of the format, and what it is. */
export const heading = <Kind extends string>(kind: Kind): {
  readonly asanakit: z.ZodLiteral<typeof FORMAT_VERSION>;
  readonly kind: z.ZodLiteral<Kind>;
} => ({
  asanakit: z.literal(FORMAT_VERSION),
  kind: z.literal(kind),
});

const MAX_JOINT_DEG = 360;

/** In stature units, except `scale`, which has none. */
const size = z.number().min(SMALLEST_SIZE);

const point = z.tuple([z.number(), z.number()]);

const point3 = z.tuple([z.number(), z.number(), z.number()]);

/** What an annotation or a prop holds on to. A point in the picture would be right for one camera only. */
const landmark = z.enum(LANDMARK_IDS);

const jointAngle = z.number().min(-MAX_JOINT_DEG).max(MAX_JOINT_DEG);

const ANTONYMS = [
  ['flex', 'extend'],
  ['abduct', 'adduct'],
  ['twist', 'externalRotation'],
  ['twist', 'internalRotation'],
  ['externalRotation', 'internalRotation'],
] as const;

/**
 * A joint rotation. A bare number is pure flexion - "forearmL: 90" bends the
 * elbow 90 degrees, the way anatomy says it. The object form speaks full
 * anatomical vocabulary: flex/extend, abduct/adduct, twist (positive =
 * external rotation) or internalRotation/externalRotation by name. Naming
 * both directions of the same axis is a contradiction and fails loudly.
 */
export const jointValue = z.union([
  jointAngle,
  strictMap({
    flex: jointAngle.optional(),
    extend: jointAngle.optional().describe('Extension: negative flexion, by its anatomical name.'),
    abduct: jointAngle.optional(),
    adduct: jointAngle.optional().describe('Adduction: toward the midline.'),
    twist: jointAngle.optional().describe('About the bone; positive = external rotation.'),
    externalRotation: jointAngle.optional(),
    internalRotation: jointAngle.optional(),
  }).superRefine((joint, ctx) => {
    for (const [a, b] of ANTONYMS) {
      if (joint[a] !== undefined && joint[b] !== undefined) {
        ctx.addIssue(contradiction({ code: 'axis-twice', names: [a, b] }));
      }
    }
  }).describe('Rotation in degrees about the bone\'s anatomical axes.'),
]).meta({ id: 'jointValue' });

type ByBone<T> = Partial<Record<BoneId, T>>;

/** A map with one entry for each bone that has something to say. */
export const byBone = <Value extends z.ZodType>(value: Value): z.ZodType<ByBone<z.output<Value>>, ByBone<z.input<Value>>> =>
  strictMap(Object.fromEntries(BONE_IDS.map((bone) => [bone, value.optional()])));

export const jointsSchema = byBone(jointValue)
  .describe('Joint rotations in degrees, relative to anatomical neutral (standing, arms down, facing +z).');

export const aimDirection = strictMap({
  azimuth: z.number().min(-360).max(360).default(0).describe('Turn from where the root faces toward the figure\'s left; 180 = behind.'),
  elevation: z.number().min(-90).max(90).default(0).describe('Rise from level; 90 = straight up along the root, -90 = straight down.'),
  twist: jointAngle.default(0).describe('Turn about the bone, as in `joints`: positive = external rotation, on the trunk to the figure\'s left.'),
}).meta({ id: 'aimDirection', description: 'Where this bone points, seen from the root of the figure. It turns with the root, not with the parent bone.' });

export const cameraSchema = z
  .union([
    z.enum(CAMERA_PRESET_IDS),
    strictMap({
      azimuth: z.number().min(-360).max(360).default(0),
      elevation: z.number().min(-90).max(90).default(0),
      roll: z.number().min(-180).max(180).default(0),
    }),
  ])
  .describe('Default viewpoint: a preset name, or orbit angles in degrees. The CLI --camera flag overrides it.');

/** The bones of a figure, whole or of a variation, where `null` takes the bone of the base away and says nothing about it. */
interface BoneMaps {
  readonly joints?: ByBone<unknown> | null | undefined;
  readonly aim?: ByBone<{ readonly azimuth: number; readonly elevation: number } | null> | null | undefined;
}

/** What the maps of bones say must not contradict itself. */
export const checkBones = ({ joints, aim }: BoneMaps, ctx: z.core.$RefinementCtx): void => {
  for (const bone of BONE_IDS) {
    const direction = aim?.[bone] ?? null;
    if (direction === null) continue;
    // The solver takes `aim` and throws `joints` away. Throwing an author's
    // words away in silence is how a pose ends up meaning something nobody wrote.
    if ((joints?.[bone] ?? null) !== null) {
      ctx.addIssue(contradiction({ code: 'joint-and-aim', bone }, ['joints', bone]));
    }

    const { azimuth, elevation } = direction;
    if (isAtPole(elevation) && azimuth !== 0) {
      ctx.addIssue(contradiction({ code: 'azimuth-at-pole', bone, azimuth, elevation }, ['aim', bone, 'azimuth']));
    }
  }
};

export const figureSchema = strictMap({
  /** Drop the figure so its lowest point rests on the ground plane. */
  grounded: z.boolean().default(true),
  root: strictMap({
    position: point3.default([0, 0, 0]),
    yaw: z.number().default(0).describe('Turn the whole figure in degrees; positive faces it toward its left.'),
    pitch: z.number().default(0).describe('Tip the whole figure forward in degrees; 90 = horizontal, face down.'),
    roll: z.number().default(0).describe('Cartwheel the whole figure in degrees; positive lifts its left side.'),
    scale: size.default(1),
  }).prefault({}),
  joints: jointsSchema.default({}),
  aim: byBone(aimDirection)
    .default({})
    .describe('Bones pointed in a direction, seen from the root. A bone is in `joints` or here, not in both. Children still hang off it.'),
})
  .superRefine(checkBones);

const annotationBase = { label: z.string().optional(), color: z.string().optional() };

export const annotationSchema = z.discriminatedUnion('type', [
  strictMap({
    type: z.literal('angle'),
    at: landmark,
    from: landmark,
    to: landmark,
    radius: size.default(0.06),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('line'),
    from: landmark,
    to: landmark,
    dashed: z.boolean().default(true),
    extend: z.number().min(0).default(0).describe('Extend the line past both ends, in stature units.'),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('plumb'),
    at: landmark,
    dashed: z.boolean().default(true),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('arrow'),
    from: landmark,
    to: landmark,
    curve: z.number().default(0).describe('Bow the arrow sideways; negative curves the other way.'),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('label'),
    at: landmark,
    text: z.string(),
    offset: point.default([0.08, 0.04]),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('point'),
    at: landmark,
    ...annotationBase,
  }),
]);

/** Where a piece of furniture stands. All of it is above its underside, so nothing of it is below the floor. */
const standing = {
  at: point.default([0, 0]).describe('[x, z] world position of its middle.'),
  y: z.number().min(0).default(0).describe('Height of its underside: 0 is the floor, more when it lies on something.'),
  yaw: z.number().default(0).describe('Turn it about the vertical; at 0 it looks the way the practice faces.'),
};

export const propSchema = z.discriminatedUnion('type', [
  strictMap({ type: z.literal('ground'), y: z.number().default(0), width: size.default(1.6) }),
  strictMap({
    type: z.literal('mat'),
    at: point
      .default([0, 0])
      .describe('[x, z] position of the mat centre in the room. Floor furniture: it never follows the body.'),
    y: z.number().default(0),
    width: size.default(0.38).describe('Across the practice direction, in stature units.'),
    length: size.default(1.35).describe('Along the practice direction.'),
    thickness: size.default(0.006).describe('A real mat is about a centimetre thick.'),
    yaw: z.number().default(0).describe('Turn the mat; 90 lays its length along the figure\'s left-right axis.'),
  }),
  strictMap({
    type: z.literal('block'),
    at: landmark,
    rotation: z.number().default(0),
    width: size.default(0.22),
    height: size.default(0.12),
  }),
  strictMap({ type: z.literal('strap'), from: landmark, to: landmark, sag: z.number().default(0.02) }),
  strictMap({ type: z.literal('wall'), x: z.number().default(-0.9), facing: z.enum(['left', 'right']).default('left') }),
  strictMap({
    type: z.literal('bolster'),
    ...standing,
    length: size.default(0.4).describe('Along the practice direction.'),
    diameter: size.default(0.13),
  }),
  strictMap({
    type: z.literal('chair'),
    ...standing,
    width: size.default(0.28),
    depth: size.default(0.28).describe('From the back to the front edge of the seat.'),
    seatHeight: size.default(0.25).describe('From the feet of the chair to the top of its seat.'),
    backHeight: size.default(0.21).describe('How far the back rises above the seat.'),
  }),
  strictMap({
    type: z.literal('blanket'),
    ...standing,
    width: size.default(0.45).describe('Across the practice direction, folded.'),
    length: size.default(0.3).describe('Along the practice direction, folded.'),
    thickness: size.default(0.02).describe('Of all layers together.'),
  }),
]);

const modificationSchema = strictMap({
  text: z.string().min(1),
  prop: z.enum(propSchema.options.map((option) => option.shape.type.value)).optional().describe('The prop it needs.'),
}).meta({ id: 'modification', description: 'An easier or another way to do the pose.' });

/**
 * A whole pose. One that names a base with `extends` has a schema of its own, in variation.ts.
 * The order of the keys here is the order they are written in; so it is for every object of the format.
 */
export const poseSchema = strictMap({
  ...heading('pose'),
  id: idSchema.describe('Stable slug, unique within a library.'),
  name: z.string().min(1).describe('The common English name.'),
  sanskrit: z.string().optional().describe('The Sanskrit name in IAST letters.'),
  translation: z.string().optional().describe('What the Sanskrit name means, word by word.'),
  aliases: z.array(z.string().min(1)).default([]).describe('Other names somebody may search for.'),
  family: z.string().optional()
    .describe(`Kind of posture. Any text; recommended: ${RECOMMENDED_FAMILIES.join(', ')}. The library is filtered by it.`),
  difficulty: z.number().int().min(1).max(5).optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).default([]),
  breath: z.enum(BREATHS).optional(),
  drishti: z.enum(DRISHTI_IDS).optional().describe('Where the eyes look.'),
  cues: z.array(z.string()).default([]).describe('Teaching cues, rendered as a caption block.'),
  shows: z.enum(BODY_SIDES).optional()
    .describe('The side an asymmetric figure shows as it is written. A figure that is the same on both sides has none.'),
  contact: z
    .array(landmark)
    .default([])
    .describe('Landmarks that touch the floor in this posture. Validated against the solved figure.'),
  expect: z.array(expectationSchema).default([])
    .describe('What must be true of the solved figure, so that it is this asana and not only a possible body.'),
  figure: figureSchema.prefault({}),
  props: z.array(propSchema).default([]),
  annotations: z.array(annotationSchema).default([]),
  muscles: strictMap({
    engaged: z.array(z.enum(MUSCLE_IDS)).default([]),
    stretched: z.array(z.enum(MUSCLE_IDS)).default([]),
  }).prefault({}),
  camera: cameraSchema.default('front'),
  counterposes: z.array(idSchema).default([]).describe('Ids of poses that balance this one. Each must exist in the library in use.'),
  cautions: z.array(z.string()).default([]).describe('When to take care, or to leave the pose out.'),
  modifications: z.array(modificationSchema).default([]).describe('Easier or other ways to do it.'),
  references: z.array(referenceSchema).default([]).describe('Books that show the posture.'),
  review: reviewSchema.optional(),
  source: z.string().optional().describe('Where the posture data came from, for attribution.'),
  derivedFrom: derivedFromSchema,
  updated: dateSchema.optional().describe('Date of the last change.'),
  by: z.string().optional().describe('Who made it.'),
});

export type PoseSpec = z.output<typeof poseSchema>;
export type PoseSpecInput = z.input<typeof poseSchema>;

/** A pose as it may stand inside a sheet: the sheet has said already which format it is, and only a pose can stand there. */
export type EmbeddedPoseInput = Omit<PoseSpecInput, 'asanakit' | 'kind'> & {
  asanakit?: PoseSpecInput['asanakit'] | undefined;
  kind?: PoseSpecInput['kind'] | undefined;
};

/** The heading is filled in here like any other default, so a pose taken out of a sheet is a whole one. */
export const embeddedPoseSchema: z.ZodType<PoseSpec, EmbeddedPoseInput> = strictMap({
  ...poseSchema.shape,
  asanakit: poseSchema.shape.asanakit.default(FORMAT_VERSION),
  kind: poseSchema.shape.kind.default('pose'),
});

export type FigureSpec = z.output<typeof figureSchema>;
export type CameraSpec = z.output<typeof cameraSchema>;
export type Annotation = z.output<typeof annotationSchema>;
export type Prop = z.output<typeof propSchema>;

/** One practice step: a pose reference plus how it is practised. Shared by sequences and sheets. */
export const stepSchema = strictMap({
  pose: z.string().describe('Pose id, resolved against the loaded pose library.'),
  label: z.string().optional(),
  breath: z.enum(BREATHS).optional(),
  count: z.number().int().min(1).default(1).describe('Breaths held.'),
  side: z.enum(STEP_SIDES).default('none'),
  note: z.string().optional(),
});

export const sectionSchema = strictMap({
  name: z.string(),
  steps: z.array(stepSchema),
  derivedFrom: derivedFromSchema,
});

export type StepSpec = z.output<typeof stepSchema>;
export type SectionSpec = z.output<typeof sectionSchema>;

export const sequenceSchema = strictMap({
  ...heading('sequence'),
  id: idSchema,
  name: z.string().min(1),
  tradition: z.string().optional(),
  description: z.string().optional(),
  sections: z.array(sectionSchema).default([]),
});

export type SequenceSpec = z.output<typeof sequenceSchema>;
export type SequenceSpecInput = z.input<typeof sequenceSchema>;
