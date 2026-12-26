/** From a point of the screen to the part of the figure under it. */
import { Raycaster, Vector2, type Camera, type Object3D } from 'three';
import { BONE_IDS, boneEndingAt, type BoneId, LANDMARK_IDS, type LandmarkId } from '@franzenzenhofer/asanakit-engine';

/** What a finger took hold of. */
export interface PickTarget {
  /** The bone that moves. */
  readonly bone: BoneId;
  /** The joint at the end of that bone, if the finger is on the joint and not on the bone itself. */
  readonly joint: LandmarkId | null;
}

/** In pixels of the window, as a pointer event gives them. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** The picture on the screen: where it is, through which camera, and of which figure. */
export interface View {
  readonly rect: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
  readonly camera: Camera;
  readonly figure: Object3D;
}

const isBoneId = (value: string): value is BoneId => (BONE_IDS as readonly string[]).includes(value);
const isLandmarkId = (value: string): value is LandmarkId => (LANDMARK_IDS as readonly string[]).includes(value);

/** `buildFigureScene` names its objects `bone:`, `joint:` or `grab:` and the id. */
const targetNamed = (name: string): PickTarget | null => {
  const [kind, id = ''] = name.split(':');
  if (kind === 'bone' && isBoneId(id)) return { bone: id, joint: null };
  if ((kind !== 'joint' && kind !== 'grab') || !isLandmarkId(id)) return null;
  const bone = boneEndingAt(id);
  return bone === null ? null : { bone, joint: id };
};

/**
 * What an object of the figure stands for; null for a prop, or a joint that no bone ends in. A joint is a handle:
 * pulling the knee aims the thigh, and the shin and the foot come along because they hang off it. An object inside
 * a named one, such as the shade of the head, stands for the whole.
 */
export const pickTarget = (object: Object3D): PickTarget | null =>
  targetNamed(object.name) ?? (object.parent === null ? null : pickTarget(object.parent));

export const rayThrough = (point: ScreenPoint, { rect, camera }: View): Raycaster => {
  const raycaster = new Raycaster();
  const x = ((point.x - rect.left) / rect.width) * 2 - 1;
  const y = 1 - ((point.y - rect.top) / rect.height) * 2;
  raycaster.setFromCamera(new Vector2(x, y), camera);
  return raycaster;
};

/** A joint sits on its bones, so it wins: a finger over a knee means the knee, whichever bone is nearer to the eye. */
const targetUnder = (point: ScreenPoint, view: View): PickTarget | null => {
  const targets = rayThrough(point, view)
    .intersectObject(view.figure, true)
    .map(({ object }) => pickTarget(object))
    .filter((target) => target !== null);
  return targets.find(({ joint }) => joint !== null) ?? targets[0] ?? null;
};

/** The exact point first, then a widening cross, in pixels: a bone is thinner than a finger. */
const FINGER_OFFSETS: readonly ScreenPoint[] = [0, 8, 16, 24].flatMap((spread) =>
  spread === 0
    ? [{ x: 0, y: 0 }]
    : [{ x: spread, y: 0 }, { x: -spread, y: 0 }, { x: 0, y: spread }, { x: 0, y: -spread }],
);

/** The part of the figure at a point of the screen, or null beside it. */
export const pickAt = (point: ScreenPoint, view: View): PickTarget | null => {
  for (const offset of FINGER_OFFSETS) {
    const target = targetUnder({ x: point.x + offset.x, y: point.y + offset.y }, view);
    if (target !== null) return target;
  }
  return null;
};
