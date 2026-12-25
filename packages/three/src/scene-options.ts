/**
 * What a caller may say about the 3D figure. Apart from `scene.ts`, whose types are those of three.js: who only
 * exports a model then needs no `@types/three`.
 */
import type { MuscleId, Prop } from '@franzenzenhofer/asanakit-engine';

export interface FigureSceneOptions {
  /** Draw the joints as grabbable HANDLES. The editor wants these; an export does not. */
  readonly handles?: boolean;
  /** Bone capsule color for the right side and the centre; a light theme's ink. */
  readonly color?: string;
  /** The left side renders its own color, so profiles tell left from right. */
  readonly leftColor?: string;
  readonly engaged?: readonly MuscleId[];
  readonly stretched?: readonly MuscleId[];
  /** The things in the room, which join the scene as meshes. */
  readonly props?: readonly Prop[];
}
