/** What hides a muscle: the parts in front of the one it lies on, the flesh beside a joint, and the lines of the body. */
import type { MuscleDef } from '../../anatomy/muscles.js';
import type { Vec3 } from '../../core/vec3.js';
import type { Strip } from './muscle-strips.js';
import { type BodyPart, passageThrough } from './part.js';
import type { IsSeen } from './patch-net.js';
import { distanceFrom, jointOfPair } from './precedence.js';
import { distanceTo, type PartLines } from './strand.js';
import { isInside, type Scene } from './visibility.js';

/** In statures: how far the trunk may lie in front of its own skin. In the hollow of a fold its pieces bulge that much. */
const OWN_SKIN = 0.04;

/** The same for a muscle that goes up the neck to the skull. Where the head is laid back the rings of the neck lie far inside each other, and would bite into it. */
const NECK_SKIN = 0.1;

/** In statures: how far the skin of a part that is joined to this one has to lie over a muscle to hide it. */
const JOINED_SKIN = 0.015;

/** The same for the muscles that are the round of the seat and of the shoulder: what bulges there on the trunk or the limb is them. */
const OWN_ROUND = 0.045;
const OWN_SHOULDER = 0.06;

/** The same where the two are no longer one body, and for a muscle that lies deep in the joint. */
const BARE_SKIN = 0.003;

/** The share of its distance from a line that a muscle has to keep where it goes on over a joint. */
const NEAR_LINE = 0.85;

/** Whether a part lies over a place on the skin of another one. */
type Hides = (point: Vec3) => boolean;

/** A part in front hides everything inside its line and the paper beside it. */
const hidesBeside = (part: BodyPart, margin: number): Hides => ([x, y]) => isInside(part, [x, y], margin);

const hidesBySkin = (part: BodyPart, by: number): Hides => ([x, y, depth]) => {
  const passage = passageThrough(part, x, y);
  return passage !== null && passage[0] - depth > by;
};

/** In statures: how far the skin of a part that is joined to the one a muscle lies on, and that of the trunk itself, has to lie over it to hide it. */
export interface Bulge {
  readonly flesh: number;
  readonly fold: number;
}

/** Everything that may hide the skin of a part. */
const hidersOf = (own: BodyPart, { flesh, fold }: Bulge, margin: number, { parts, precedence, unit }: Scene): Hides[] =>
  parts.flatMap((part): Hides[] => {
    if (part.id === own.id) return own.id === 'torso' ? [hidesBySkin(own, fold * unit)] : [];
    const joint = jointOfPair(own, part);
    const isInFront = precedence(part, own) > 0;
    const beside = hidesBeside(part, margin);
    // A head that is laid back counts as in front of the neck though its skin lies behind it, and then it hides all that lies under it.
    if (joint === null || (part.id === 'head' && isInFront)) return isInFront ? [beside] : [];
    const bySkin = hidesBySkin(part, flesh * unit);
    // The trunk hardly overlaps its own limb beyond the joint, so which of the two is in front says little, and the skin decides there too.
    const beyond = part.id === 'torso' ? hidesBySkin(part, BARE_SKIN * unit) : (point: Vec3): boolean => isInFront && beside(point);
    return [(point): boolean => (distanceFrom(joint, point[0], point[1]) <= joint.reach ? bySkin(point) : beyond(point))];
  });

/** A muscle that goes on over a joint lies on two parts, and the rings of one may reach over the line of the other. That line hides it there. */
export const hidesAtLine = (strips: readonly Strip[], lines: readonly PartLines[], by: number): Hides => {
  const ways = lines.filter(({ part }) => strips.some(({ on }) => on === part)).flatMap(({ strands }) => strands);
  return ([x, y]) => ways.some((strand) => distanceTo([x, y], strand) < by * NEAR_LINE);
};

const fleshOver = ({ isDeep, isHeldAbove, isOverHip }: MuscleDef): number => {
  if (isDeep) return BARE_SKIN;
  if (isHeldAbove) return OWN_SHOULDER;
  return isOverHip ? OWN_ROUND : JOINED_SKIN;
};

export const bulgeOf = (muscle: MuscleDef): Bulge => ({ flesh: fleshOver(muscle), fold: muscle.pieces.some(({ bone, t1 }) => bone === 'neck' && t1 === 1) ? NECK_SKIN : OWN_SKIN });

/** Whether a place on the skin of a part is seen. That depends on how far a muscle bulges out of a joint. Each answer is made when it is first asked for. */
export const seersIn = (scene: Scene, margin: number): ((muscle: MuscleDef, part: BodyPart) => IsSeen) => {
  const known = new Map<string, IsSeen>();
  return (muscle, part) => {
    const bulge = bulgeOf(muscle);
    const key = `${part.id} ${bulge.flesh} ${bulge.fold}`;
    const before = known.get(key);
    if (before !== undefined) return before;
    const hiders = hidersOf(part, bulge, margin, scene);
    const isSeen: IsSeen = (point) => !hiders.some((hides) => hides(point));
    known.set(key, isSeen);
    return isSeen;
  };
};
