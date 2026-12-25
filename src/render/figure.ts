import { curveCatmullRomClosed, line } from 'd3-shape';
import type { BoneId } from '../core/types.js';
import type { Vec2 } from '../core/vec2.js';
import { snapView, type ViewBone, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { drawnLine } from './hand.js';
import { renderHead } from './head.js';
import { el, group, type SvgNode } from './svg.js';

const JOINT_LANDMARKS = [
  'shoulderL',
  'elbowL',
  'wristL',
  'shoulderR',
  'elbowR',
  'wristR',
  'hipJointL',
  'kneeL',
  'ankleL',
  'hipJointR',
  'kneeR',
  'ankleR',
  'chest',
  'hipCenter',
] as const;

const TORSO_BONES: readonly BoneId[] = ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'clavicleR', 'hipL', 'hipR'];

/** A limb this far behind the torso reads as "the far side" and gets the lighter stroke. */
const FAR_DEPTH = 0.02;

/** Something to paint, at a depth. Farther primitives go down first. */
interface Primitive {
  readonly depth: number;
  /** Stable tiebreak so equal depths never reorder between runs. */
  readonly key: string;
  readonly node: SvgNode;
}

/**
 * Farthest first. Ties break by code point, never by locale: every machine must
 * write the same bytes for the same pose.
 */
const paintOrder = (a: Primitive, b: Primitive): number =>
  a.depth - b.depth || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

const torsoDepth = (skeleton: ViewSkeleton): number => {
  const depths = TORSO_BONES.map((id) => skeleton.bones[id].depth);
  return snapView(depths.reduce((sum, d) => sum + d, 0) / depths.length);
};

/**
 * A bone, laid down as a pen mark. perfect-freehand gives back the OUTLINE of
 * the mark, so it is filled, not stroked - which is what a pen mark is. A style
 * with no hand in it (`hand: 0`) gets the old ruled line, stroked as before.
 */
const boneLine = (bone: ViewBone, farOpacity: number | undefined, ctx: RenderContext): SvgNode => {
  const { proj, style } = ctx;
  const colour = bone.side === 'left' ? style.figure.strokeLeft : style.figure.stroke;
  const width = style.figure.strokeWidth * proj.s;
  const d = drawnLine(proj.p(bone.start), proj.p(bone.end), { hand: style.hand, width });

  return el('path', {
    'data-bone': bone.id,
    'data-side': bone.side,
    d,
    fill: style.hand > 0 ? colour : 'none',
    stroke: style.hand > 0 ? 'none' : colour,
    'stroke-width': style.hand > 0 ? undefined : width,
    'stroke-linecap': style.hand > 0 ? undefined : style.figure.lineCap,
    opacity: farOpacity,
  });
};

const closedPath = line<Vec2>()
  .x((p) => p[0])
  .y((p) => p[1])
  .curve(curveCatmullRomClosed);

/** A filled trunk between the shoulders and the hips, for the heavier styles. */
const torsoShape = ({ skeleton, proj, style }: RenderContext): SvgNode | null => {
  if (style.figure.torsoWidth <= 0) return null;
  const l = skeleton.landmarks;
  const outline: Vec2[] = [l.shoulderL, l.chest, l.shoulderR, l.hipJointR, l.hipCenter, l.hipJointL].map((p) =>
    proj.p(p),
  );
  const d = closedPath(outline);
  if (d === null) return null;
  return el('path', {
    'data-part': 'torso',
    d,
    fill: style.figure.fill === 'none' ? style.figure.stroke : style.figure.fill,
    stroke: style.figure.stroke,
    'stroke-width': style.figure.torsoWidth * proj.s,
    'stroke-linejoin': 'round',
  });
};

const joints = ({ skeleton, proj, style }: RenderContext): SvgNode | null => {
  if (style.figure.joints !== 'dots') return null;
  return group(
    { 'data-part': 'joints' },
    JOINT_LANDMARKS.map((id) => {
      const [cx, cy] = proj.p(skeleton.landmarks[id]);
      return el('circle', {
        'data-joint': id,
        cx,
        cy,
        r: style.figure.jointRadius * proj.s * skeleton.scale,
        fill: id.endsWith('L') ? style.figure.strokeLeft : style.figure.stroke,
      });
    }),
  );
};

/**
 * Draw the figure farthest-first: every bone, the trunk and the head are
 * depth-sorted primitives from the camera projection, so any viewpoint reads
 * as a body rather than a tangle. Limbs well behind the torso take the
 * lighter "far" stroke - real depth doing what the old per-view flag faked.
 */
export const renderFigure = (ctx: RenderContext): SvgNode => {
  const { skeleton, style } = ctx;
  const centre = torsoDepth(skeleton);
  const optional = (node: SvgNode | null): SvgNode[] => (node === null ? [] : [node]);

  const boneNodes: Primitive[] = Object.values(skeleton.bones).map((bone) => {
    const far = style.figure.farOpacity < 1 && bone.depth < centre - FAR_DEPTH;
    return {
      depth: bone.depth,
      key: bone.id,
      node: boneLine(bone, far ? style.figure.farOpacity : undefined, ctx),
    };
  });

  const solids: Primitive[] = [
    ...optional(torsoShape(ctx)).map((node) => ({ depth: centre, key: 'torso', node })),
    ...optional(renderHead(ctx)).map((node) => ({ depth: skeleton.bones.head.depth, key: 'head', node })),
  ];

  const painted = [...boneNodes, ...solids].sort(paintOrder);

  return group({ 'data-layer': 'figure' }, [...painted.map((p) => p.node), ...optional(joints(ctx))]);
};
