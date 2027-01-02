/** The bones as the lines they are in the picture, in the order of the skeleton. */
import { bodyPoint, OUTER_TOES } from '../core/body.js';
import type { BoneId } from '../core/types.js';
import { dist } from '../core/vec2.js';
import { type ViewBone, viewProjector } from './camera.js';
import type { RenderContext } from './context.js';
import { arrivalAt } from './ellipse.js';
import type { BoneLine } from './gaps.js';
import { inkWidth } from './hand.js';
import { headOutline, headShape } from './head-shape.js';
import { STYLES } from './styles.js';

/** The stroke of a foot ends at the outer toes, which are in sight from the front too, and not at the end of its bone. */
const footLine = (bone: ViewBone, { skeleton, proj }: RenderContext): BoneLine => {
  const { bones, scale } = skeleton.source;
  const [x, y, depth] = viewProjector(skeleton.camera)(bodyPoint(bones[bone.id], OUTER_TOES, scale));
  return { from: proj.p(bone.start), to: proj.p([x, y]), depths: [bone.depths[0] * proj.s, depth * proj.s] };
};

/**
 * The line of a bone. The neck reaches to the outline of the head and no further: seen at a slant the end of its bone lies
 * inside the outline, and in a style with a small round head short of it.
 */
const lineOf = (bone: ViewBone, ctx: RenderContext): BoneLine => {
  if (bone.id === 'footL' || bone.id === 'footR') return footLine(bone, ctx);
  const { proj, style } = ctx;
  const [from, end] = [proj.p(bone.start), proj.p(bone.end)];
  const endsAtHead = bone.id === 'neck' && style.head.shape !== 'none';
  const to = endsAtHead ? arrivalAt(headOutline(headShape(ctx)), from, end) : end;
  return { from, to, depths: [bone.depths[0] * proj.s, bone.depths[1] * proj.s] };
};

/** The short lines from the spine out to a shoulder or a hip, and the limb that goes on from there. */
const GIRDLE = [['clavicleL', 'upperArmL'], ['clavicleR', 'upperArmR'], ['hipL', 'thighL'], ['hipR', 'thighR']] as const;

/** In widths of a line: a shorter one is a knob beside the spine and no line. */
const KNOB = 2;

/**
 * A collarbone or a hip that points at the camera is not drawn, and the arm or the leg begins at the spine. It stays as near to the camera
 * as it is: the far arm is still behind the head. Dots on the joints show where
 * they are, so with them the figure keeps its lines.
 */
const withoutKnobs = (lines: ReadonlyMap<BoneId, BoneLine>, { proj, style }: RenderContext): ReadonlyMap<BoneId, BoneLine> => {
  const shortest = KNOB * inkWidth({ hand: style.hand, width: STYLES[style.id].figure.strokeWidth * proj.s });
  const knobs = style.figure.joints === 'dots' ? [] : GIRDLE.flatMap(([girdle, limb]) => {
    const [short, long] = [lines.get(girdle), lines.get(limb)];
    if (short === undefined || long === undefined || dist(short.from, short.to) >= shortest) return [];
    return [{ girdle, limb, line: { from: short.from, to: long.to, depths: long.depths } }];
  });
  const isKnob = (id: BoneId): boolean => knobs.some(({ girdle }) => girdle === id);
  return new Map([...lines].filter(([id]) => !isKnob(id)).map(([id, line]) => [id, knobs.find(({ limb }) => limb === id)?.line ?? line]));
};

/** Every bone but the one in the head. That one is no line: what shows it is the head itself (`head.ts`). */
export const boneLines = (ctx: RenderContext): ReadonlyMap<BoneId, BoneLine> =>
  withoutKnobs(new Map(Object.values(ctx.skeleton.bones).filter(({ id }) => id !== 'head').map((bone) => [bone.id, lineOf(bone, ctx)])), ctx);
