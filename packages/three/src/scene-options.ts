/**
 * What a caller may say about the 3D figure. Apart from `scene.ts`, whose types are those of three.js: who only
 * exports a model then needs no `@types/three`.
 */
import type { MuscleEntry, Prop, Style } from '@franzenzenhofer/asanakit-engine';

export interface FigureSceneOptions {
  /** What the figure looks like: the style a picture is drawn in, the default one if none is given. */
  readonly style?: Style;
  /** Put invisible HANDLES over the joints, for a finger to grab. The editor wants these; an export does not. */
  readonly handles?: boolean;
  /** The muscles that work and those that are stretched, drawn on the skin in a style that shows muscles. */
  readonly engaged?: readonly MuscleEntry[];
  readonly stretched?: readonly MuscleEntry[];
  /** The things in the room, which join the scene as meshes. */
  readonly props?: readonly Prop[];
}
