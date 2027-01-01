/** The dots on the joints, in a style that has them. */
import type { BoneId, LandmarkId } from '../core/types.js';
import type { Vec2 } from '../core/vec2.js';
import type { BoneMark } from './bones.js';
import type { RenderContext } from './context.js';
import { JUST_IN_FRONT, type Mark, type Primitive } from './paint-order.js';
import { el, type SvgNode } from './svg.js';

/** Every joint that gets a dot, with the bones that meet in it. */
const JOINTS = {
  shoulderL: ['clavicleL', 'upperArmL'],
  elbowL: ['upperArmL', 'forearmL'],
  wristL: ['forearmL', 'handL'],
  shoulderR: ['clavicleR', 'upperArmR'],
  elbowR: ['upperArmR', 'forearmR'],
  wristR: ['forearmR', 'handR'],
  hipJointL: ['hipL', 'thighL'],
  kneeL: ['thighL', 'shinL'],
  ankleL: ['shinL', 'footL'],
  hipJointR: ['hipR', 'thighR'],
  kneeR: ['thighR', 'shinR'],
  ankleR: ['shinR', 'footR'],
  chest: ['thorax', 'neck', 'clavicleL', 'clavicleR'],
  hipCenter: ['pelvis', 'hipL', 'hipR'],
} as const satisfies Partial<Record<LandmarkId, readonly BoneId[]>>;

/** The same joints, for whoever needs no more than their names. */
export const DOTTED_JOINTS = Object.keys(JOINTS) as readonly (keyof typeof JOINTS)[];

const dotOf = (id: keyof typeof JOINTS, { skeleton, proj, style }: RenderContext): SvgNode => {
  const [cx, cy] = proj.p(skeleton.landmarks[id]);
  return el('circle', {
    'data-joint': id,
    cx,
    cy,
    r: style.figure.jointRadius * proj.s * skeleton.scale,
    fill: id.endsWith('L') ? style.figure.strokeLeft : style.figure.stroke,
  });
};

/** Each dot lies just over the nearest of the bones that meet in it, so whatever is in front of the limb covers it too. */
export const jointMarks = (ctx: RenderContext, marks: readonly BoneMark[]): Primitive[] => {
  if (ctx.style.figure.joints !== 'dots') return [];
  return DOTTED_JOINTS.map((id) => {
    const at = ctx.skeleton.source.landmarks[id];
    const meeting = marks.filter(({ bones }) => JOINTS[id].some((bone) => bones.includes(bone)));
    const nearest = Math.max(...meeting.map(({ depth }) => depth));
    return { depth: nearest + JUST_IN_FRONT, key: `joint ${id}`, node: dotOf(id, ctx), lines: [[at, at]] };
  });
};

/** A dot for every joint that lies open. `isHidden` is asked whether something lies over the place where these bones meet. */
export const jointDots = (ctx: RenderContext, isHidden: (at: Vec2, meeting: readonly BoneId[]) => boolean): Mark[] => {
  if (ctx.style.figure.joints !== 'dots') return [];
  return DOTTED_JOINTS.filter((id) => !isHidden(ctx.proj.p(ctx.skeleton.landmarks[id]), JOINTS[id])).map((id) => {
    const at = ctx.skeleton.source.landmarks[id];
    return { node: dotOf(id, ctx), lines: [[at, at]] };
  });
};
