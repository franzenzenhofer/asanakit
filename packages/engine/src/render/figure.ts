import type { Vec2 } from '../core/vec2.js';
import { bellyPrimitives, type MuscleWork } from './anatomy.js';
import { boneMarks, inPaintOrder, type Primitive, trunkDepth } from './bones.js';
import type { RenderContext } from './context.js';
import { renderHead } from './head.js';
import { closedSpline } from './spline.js';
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

/** Behind the name of every bone, so at one depth the trunk covers the arms as it covers the legs. */
const TORSO_KEY = '~torso';

/** A filled trunk between the shoulders and the hips, for the heavier styles. */
const torsoShape = ({ skeleton, proj, style }: RenderContext): SvgNode | null => {
  if (style.figure.torsoWidth <= 0) return null;
  const l = skeleton.landmarks;
  const outline: Vec2[] = [l.chest, l.shoulderR, l.hipJointR, l.hipCenter, l.hipJointL, l.shoulderL].map((p) =>
    proj.p(p),
  );
  return el('path', {
    'data-part': 'torso',
    d: closedSpline(outline),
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
 * Draw the figure farthest-first: the bones, the trunk and the head are
 * depth-sorted primitives from the camera projection, so any viewpoint reads
 * as a body rather than a tangle. In a style that shows muscles their bellies are sorted in with them.
 */
export const renderFigure = (ctx: RenderContext, muscles: MuscleWork): SvgNode => {
  const { skeleton } = ctx;
  const optional = (node: SvgNode | null): SvgNode[] => (node === null ? [] : [node]);

  const solids: Primitive[] = [
    ...optional(torsoShape(ctx)).map((node) => ({ depth: trunkDepth(skeleton), key: TORSO_KEY, node })),
    ...optional(renderHead(ctx)).map((node) => ({ depth: skeleton.bones.head.depth, key: 'head', node })),
  ];

  const lines = boneMarks(ctx);
  const painted = inPaintOrder([...bellyPrimitives(ctx, muscles, lines), ...lines, ...solids]);

  return group({ 'data-layer': 'figure' }, [...painted.map((p) => p.node), ...optional(joints(ctx))]);
};
