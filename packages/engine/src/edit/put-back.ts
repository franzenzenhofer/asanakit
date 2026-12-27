/** Hands and feet, elbows and knees that a turned joint took from their place on the floor, brought back to it. */
import type { LandmarkId } from '../core/types.js';
import { len3, sub3, type Vec3 } from '../core/vec3.js';
import type { PoseSpecInput } from '../format/index.js';
import { figureOf, withBoneOf } from './bone.js';
import type { FigureInput } from './joints.js';
import { LIMB_BONES, limbPointOf } from './limb.js';
import { postureOf, type Posture } from './posture.js';
import { onFloorIn, putAt } from './put-at.js';

/** Elbows and knees first, because a hand or foot is put back with its elbow or knee held. Left and right are put back at the same time. */
const LIMB_POINTS = [
  ['elbowL', 'elbowR'], ['kneeL', 'kneeR'], ['wristL', 'wristR'], ['ankleL', 'ankleR'], ['handTipL', 'handTipR'], ['toeL', 'toeR'],
] as const;

type LimbPoint = (typeof LIMB_POINTS)[number][number];

/** Nearer to its place than this, in statures, a point stays: whole degrees do not get it nearer. */
const IN_PLACE = 0.0025;

/** A figure with the bones of a pose, and with everything else of its own. */
const withBonesOf = (figure: FigureInput, pose: PoseSpecInput): FigureInput => {
  const { joints, aim } = figureOf(pose);
  return { ...figure, ...(joints === undefined ? {} : { joints }), ...(aim === undefined ? {} : { aim }) };
};

/**
 * The same figure held at the height where it is now. A foot that was turned down through the floor would lift a grounded
 * figure, and it could not be pulled up again, because it would be all the figure stands on.
 */
const heldInTheAir = ({ pose, skeleton }: Posture): FigureInput => {
  const figure = figureOf(pose);
  const [x, , z] = figure.root?.position ?? [0, 0, 0];
  return { ...figure, grounded: false, root: { ...figure.root, position: [x, skeleton.landmarks.hipCenter[1], z] } };
};

/** The pose with the limb of this point as another pose has it. */
const withLimbOf = (pose: PoseSpecInput, id: LimbPoint, other: PoseSpecInput): PoseSpecInput => {
  const root = limbPointOf(id)?.root;
  return root === undefined ? pose : LIMB_BONES[root].reduce((edited, bone) => withBoneOf(edited, bone, figureOf(other)), pose);
};

/** The changed pose with every point of a limb that was on the floor back in its place, and none below the floor. */
export const withPlantedBack = (before: Posture, changed: PoseSpecInput): PoseSpecInput => {
  const { landmarks, bounds, scale } = before.skeleton;
  const onFloor = onFloorIn(before);
  const planted: LandmarkId[] = [];
  let posture = postureOf({ ...changed, figure: withBonesOf(heldInTheAir(before), changed) });
  for (const pair of LIMB_POINTS) {
    const from = posture;
    const away = pair.flatMap((id) => {
      const now = from.skeleton.landmarks[id];
      const place: Vec3 = onFloor.includes(id) ? landmarks[id] : [now[0], Math.max(now[1], bounds.minY), now[2]];
      return len3(sub3(now, place)) > IN_PLACE * scale ? [{ id, place }] : [];
    });
    // Each side is put back from the same pose, or the second would find another floor than the first.
    const back = away.map(({ id, place }) => ({ id, pose: putAt(from, id, place, { planted, bothSides: false }) }));
    if (back.length > 0) posture = postureOf(back.reduce((pose, { id, pose: other }) => withLimbOf(pose, id, other), from.pose));
    planted.push(...pair.filter((id) => onFloor.includes(id)));
  }
  return { ...changed, figure: withBonesOf(figureOf(before.pose), posture.pose) };
};
