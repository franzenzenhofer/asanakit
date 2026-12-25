import { belliesOf, type Belly } from '../anatomy/bellies.js';
import { MUSCLES } from '../anatomy/muscles.js';
import type { Vec2 } from '../core/vec2.js';
import type { Vec3 } from '../core/vec3.js';
import type { PoseSpec } from '../format/index.js';
import { MUSCLE_IDS, type MuscleId } from '../format/vocabulary.js';
import type { BoneMark } from './bones.js';
import { snapView, viewProjector } from './camera.js';
import type { RenderContext } from './context.js';
import type { Primitive } from './paint-order.js';
import { moveTo, quadraticTo } from './path.js';
import type { Style } from './styles.js';
import { el } from './svg.js';

export type MuscleState = 'engaged' | 'stretched' | 'resting';

/** Which muscles of a pose work and which are stretched. */
export type MuscleWork = PoseSpec['muscles'];

const stateOf = (id: MuscleId, { engaged, stretched }: MuscleWork): MuscleState => {
  if (engaged.includes(id)) return 'engaged';
  if (stretched.includes(id)) return 'stretched';
  return 'resting';
};

const fillFor = (state: MuscleState, style: Style): string => {
  if (state === 'engaged') return style.muscles.engaged;
  if (state === 'stretched') return style.muscles.stretched;
  return style.muscles.base;
};

type ToView = (point: Vec3) => Vec3;

/**
 * A round body of one thickness, seen from anywhere, is its middle line drawn with a round pen of that
 * thickness. Seen from its end it is a disc.
 */
const bellyPath = ({ start, bow, end }: Belly, toView: ToView, { proj }: RenderContext): string => {
  const inPicture = (point: Vec3): Vec2 => {
    const [x, y] = toView(point);
    return proj.p([x, y]);
  };
  return moveTo(inPicture(start)) + quadraticTo(inPicture(bow), inPicture(end));
};

const musclePrimitives = (id: MuscleId, state: MuscleState, ctx: RenderContext, lines: readonly BoneMark[]): Primitive[] => {
  const { skeleton, proj, style } = ctx;
  const toView = viewProjector(skeleton.camera);
  return belliesOf(MUSCLES[id], skeleton.source).flatMap((belly, i) =>
    lines
      .filter(({ bones }) => bones.includes(belly.bone))
      .map(({ depth }) => ({
        // Measured from the mark of its own bone, so a belly on the far side always goes down before that
        // mark. On neither side it goes down first too: "belly" comes before the name of every bone.
        depth: snapView(depth + toView(belly.offset)[2]),
        key: `belly ${id} ${belly.bone} ${i}`,
        lines: [[belly.start, belly.bow], [belly.bow, belly.end]] as const,
        node: el('path', {
          'data-muscle': id,
          'data-muscle-bone': belly.bone,
          'data-muscle-state': state,
          d: bellyPath(belly, toView, ctx),
          fill: 'none',
          stroke: fillFor(state, style),
          'stroke-width': belly.width * proj.s,
          'stroke-linecap': 'round',
          opacity: style.muscles.opacity,
        }),
      })),
  );
};

/** The bellies of all muscles, each at the depth of its bone and on its side of it. None in a style without muscles. */
export const bellyPrimitives = (ctx: RenderContext, work: MuscleWork, lines: readonly BoneMark[]): Primitive[] =>
  ctx.style.muscles.show ? MUSCLE_IDS.flatMap((id) => musclePrimitives(id, stateOf(id, work), ctx, lines)) : [];
