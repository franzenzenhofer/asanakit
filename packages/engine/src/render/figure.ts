import { bellyPrimitives, type MuscleWork } from './anatomy.js';
import { boneMarks, headDepth, inPaintOrder, type Primitive } from './bones.js';
import type { RenderContext } from './context.js';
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
  const optional = (node: SvgNode | null): SvgNode[] => (node === null ? [] : [node]);

  const head = optional(renderHead(ctx)).map((node): Primitive => ({ depth: headDepth(ctx), key: 'head', node }));

  const marks = boneMarks(ctx);
  const painted = inPaintOrder([...bellyPrimitives(ctx, muscles, marks), ...marks, ...head]);

  return group({ 'data-layer': 'figure' }, [...painted.map((p) => p.node), ...optional(joints(ctx))]);
};
