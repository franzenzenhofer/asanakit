import { z } from 'zod';
import { CAMERA_PRESET_IDS, type CameraPresetId } from '../core/camera.js';
import { BONE_IDS, LANDMARK_IDS, type BoneId } from '../core/types.js';
import { isAtPole, SMALLEST_SIZE } from './numbers.js';
import { strictJsonSchema, strictMap } from './strict.js';
import { FORMAT_VERSION, versionProblem } from './version.js';
import { MUSCLE_IDS } from './vocabulary.js';

/** How every document begins: the version of the format, and what it is. */
export const heading = <Kind extends string>(kind: Kind): {
  readonly asanakit: z.ZodLiteral<typeof FORMAT_VERSION>;
  readonly kind: z.ZodLiteral<Kind>;
} => ({
  asanakit: z.literal(FORMAT_VERSION, { error: ({ input }) => versionProblem(input, kind) }),
  kind: z.literal(kind, `this must be "${kind}"`),
});

const MAX_JOINT_DEG = 360;

/** In stature units, except `scale`, which has none. */
const size = z.number().min(SMALLEST_SIZE);

const point = z.tuple([z.number(), z.number()]);

const point3 = z.tuple([z.number(), z.number(), z.number()]);

/** Anything an annotation or prop can be pinned to: a named landmark or a raw picture-plane point. */
const anchor = z.union([z.enum(LANDMARK_IDS), point]);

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
const jointValue = z.union([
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
        ctx.addIssue({ code: 'custom', message: `"${a}" and "${b}" name the same axis; give one or the other` });
      }
    }
  }).describe('Rotation in degrees about the bone\'s anatomical axes.'),
]).meta({ id: 'jointValue' });

type ByBone<T> = Partial<Record<BoneId, T>>;

/** A map with one entry for each bone that has something to say. */
const byBone = <Value extends z.ZodType>(value: Value): z.ZodType<ByBone<z.output<Value>>, ByBone<z.input<Value>>> =>
  strictMap(Object.fromEntries(BONE_IDS.map((bone) => [bone, value.optional()])));

export const jointsSchema = byBone(jointValue)
  .describe('Joint rotations in degrees, relative to anatomical neutral (standing, arms down, facing +z).');

const worldDirection = strictMap({
  azimuth: z.number().min(-360).max(360).default(0).describe('Turn from +z (facing direction) toward +x (the figure\'s left).'),
  elevation: z.number().min(-90).max(90).default(0).describe('Rise from horizontal; 90 = straight up, -90 = straight down.'),
  twist: jointAngle.optional().describe('Rotation about the bone\'s own axis, after aiming it.'),
}).meta({ id: 'worldDirection', description: 'An absolute direction for this bone in world space, overriding its parent chain.' });

export const cameraSchema = z
  .union([
    z.enum(CAMERA_PRESET_IDS as [CameraPresetId, ...CameraPresetId[]]),
    strictMap({
      azimuth: z.number().min(-360).max(360).default(0),
      elevation: z.number().min(-90).max(90).default(0),
      roll: z.number().min(-180).max(180).default(0),
    }),
  ])
  .describe('Default viewpoint: a preset name, or orbit angles in degrees. The CLI --camera flag overrides it.');

export const figureSchema = strictMap({
  /** Swap all left and right joint values: the "other side" of an asymmetric asana. */
  mirror: z.boolean().default(false),
  /** Drop the figure so its lowest point rests on the ground plane. */
  grounded: z.boolean().default(true),
  root: strictMap({
    position: point3.default([0, 0, 0]),
    yaw: z.number().default(0).describe('Turn the whole figure in degrees; positive faces it toward its left.'),
    pitch: z.number().default(0).describe('Tip the whole figure forward in degrees; 90 = horizontal, face down.'),
    roll: z.number().default(0).describe('Cartwheel the whole figure in degrees; positive drops its left side.'),
    scale: size.default(1),
  }).prefault({}),
  joints: jointsSchema.default({}),
  world: byBone(worldDirection)
    .default({})
    .describe('Absolute bone directions, overriding `joints` for that bone. Children still hang off it.'),
})
  .superRefine((figure, ctx) => {
    for (const bone of BONE_IDS) {
      const direction = figure.world[bone];
      if (direction === undefined) continue;
      // The solver takes `world` and throws `joints` away. Throwing an author's
      // words away in silence is how a pose ends up meaning something nobody wrote.
      if (figure.joints[bone] !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['joints', bone],
          message: `"${bone}" is given in both "joints" and "world". A world direction overrides the joint entirely, so the joint value would be silently ignored - give one or the other.`,
        });
      }

      const { azimuth, elevation } = direction;
      if (isAtPole(elevation) && azimuth !== 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['world', bone, 'azimuth'],
          message: `"${bone}" points straight ${elevation > 0 ? 'up' : 'down'} (elevation ${elevation}), so its azimuth of ${azimuth} does nothing and is discarded. Set azimuth to 0 and use "twist" to say which way it faces.`,
        });
      }
    }
  });

const annotationBase = { label: z.string().optional(), color: z.string().optional() };

export const annotationSchema = z.discriminatedUnion('type', [
  strictMap({
    type: z.literal('angle'),
    at: z.enum(LANDMARK_IDS),
    from: z.enum(LANDMARK_IDS),
    to: z.enum(LANDMARK_IDS),
    radius: size.default(0.06),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('line'),
    from: anchor,
    to: anchor,
    dashed: z.boolean().default(true),
    extend: z.number().min(0).default(0).describe('Extend the line past both ends, in stature units.'),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('plumb'),
    at: anchor,
    dashed: z.boolean().default(true),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('arrow'),
    from: anchor,
    to: anchor,
    curve: z.number().default(0).describe('Bow the arrow sideways; negative curves the other way.'),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('label'),
    at: anchor,
    text: z.string(),
    offset: point.default([0.08, 0.04]),
    ...annotationBase,
  }),
  strictMap({
    type: z.literal('point'),
    at: anchor,
    ...annotationBase,
  }),
]);

/** Zod's own message lists the allowed types but not the one that was written. */
const describePropProblem = (issue: z.core.$ZodRawIssue): string | undefined => {
  if (issue.code !== 'invalid_union') return undefined;
  const allowed = issue.options as readonly string[];
  const { type } = issue.input as { type?: unknown };
  const problem = type === undefined ? 'type is missing' : `unknown type ${JSON.stringify(type)}`;
  return `${problem}; allowed: ${allowed.join(', ')}`;
};

export const propSchema = z.discriminatedUnion('type', [
  strictMap({ type: z.literal('ground'), y: z.number().default(0), width: size.default(1.6) }),
  strictMap({
    type: z.literal('mat'),
    at: point
      .default([0, 0])
      .describe('[x, z] world position of the mat centre. Floor furniture: it never follows the body.'),
    y: z.number().default(0),
    width: size.default(0.38).describe('Across the practice direction, in stature units.'),
    length: size.default(1.35).describe('Along the practice direction.'),
    thickness: size.default(0.006).describe('A real mat is about a centimetre thick.'),
    yaw: z.number().default(0).describe('Turn the mat; 90 lays its length along the figure\'s left-right axis.'),
  }),
  strictMap({
    type: z.literal('block'),
    at: anchor,
    rotation: z.number().default(0),
    width: size.default(0.22),
    height: size.default(0.12),
  }),
  strictMap({ type: z.literal('strap'), from: anchor, to: anchor, sag: z.number().default(0.02) }),
  strictMap({ type: z.literal('wall'), x: z.number().default(-0.9), facing: z.enum(['left', 'right']).default('left') }),
], { error: describePropProblem });

/** The order of the keys here is the order they are written in; so it is for every object of the format. */
export const poseSchema = strictMap({
  ...heading('pose'),
  id: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id must be a lowercase kebab-case slug')
    .describe('Stable slug, unique within a library.'),
  name: z.string().min(1),
  sanskrit: z.string().optional(),
  english: z.string().optional(),
  family: z.string().optional().describe('Kind of posture, e.g. "standing" or "seated". The library is filtered by it.'),
  difficulty: z.number().int().min(1).max(5).optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).default([]),
  breath: z.enum(['inhale', 'exhale', 'hold', 'free']).optional(),
  drishti: z.string().optional().describe('Gaze point (Ashtanga).'),
  cues: z.array(z.string()).default([]).describe('Teaching cues, rendered as a caption block.'),
  contact: z
    .array(z.enum(LANDMARK_IDS))
    .default([])
    .describe('Landmarks that touch the floor in this posture. Validated against the solved figure.'),
  figure: figureSchema.prefault({}),
  props: z.array(propSchema).default([]),
  annotations: z.array(annotationSchema).default([]),
  muscles: strictMap({
    engaged: z.array(z.enum(MUSCLE_IDS)).default([]),
    stretched: z.array(z.enum(MUSCLE_IDS)).default([]),
  }).prefault({}),
  camera: cameraSchema.default('front'),
  physics: z
    .enum(['none', 'settle'])
    .default('none')
    .describe('"settle" asks the command line tool to drop the figure onto the ground plane with a physics engine before rendering.'),
  source: z.string().optional().describe('Where the posture data came from, for attribution.'),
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
export type Anchor = z.output<typeof anchor>;

/** One practice step: a pose reference plus how it is practised. Shared by sequences and sheets. */
export const stepSchema = strictMap({
  pose: z.string().describe('Pose id, resolved against the loaded pose library.'),
  label: z.string().optional(),
  breath: z.enum(['inhale', 'exhale', 'hold', 'free']).optional(),
  count: z.number().int().positive().default(1).describe('Breaths held.'),
  side: z.enum(['left', 'right', 'both', 'none']).default('none'),
  note: z.string().optional(),
});

export const sectionSchema = strictMap({
  name: z.string(),
  steps: z.array(stepSchema),
});

export type StepSpec = z.output<typeof stepSchema>;
export type SectionSpec = z.output<typeof sectionSchema>;

export const sequenceSchema = strictMap({
  ...heading('sequence'),
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: z.string().min(1),
  tradition: z.string().optional(),
  description: z.string().optional(),
  sections: z.array(sectionSchema).default([]),
});

export type SequenceSpec = z.output<typeof sequenceSchema>;
export type SequenceSpecInput = z.input<typeof sequenceSchema>;

/** The JSON Schema of a kind of document, for editors and for programs that write files. */
export const jsonSchema = (kind: 'pose' | 'sequence'): Record<string, unknown> => ({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `https://asanakit.dev/schema/${kind}-v${FORMAT_VERSION}.json`,
  title: `asanakit ${kind}`,
  ...strictJsonSchema(kind === 'pose' ? poseSchema : sequenceSchema),
});
