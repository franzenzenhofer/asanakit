/** One pull at a bone, from the finger going down to the finger going up. */
import { Plane, Vector3 } from 'three';
import type { Vec3 } from '@franzenzenhofer/asanakit-engine';
import { rayThrough, type PickTarget, type ScreenPoint, type View } from './pick.js';

/**
 * Where a finger wants a bone to go. What the figure makes of it is for the caller to decide. Both points are where the figure
 * is seen, on the floor with its whole thickness, and that is higher than `solvePose` has it. The way from one to the other
 * is the same in both.
 */
export interface Pull extends PickTarget {
  /** Where the bone started when the finger took hold of it: the point it swings around. */
  readonly pivot: Vec3;
  /** Where the finger is now, at the depth the end of the bone had when the finger took hold of it. */
  readonly target: Vec3;
}

export interface Grip {
  /** The pull with the finger at this point; null while it only trembles, or points where no depth is. */
  readonly pullTo: (point: ScreenPoint, view: View) => Pull | null;
  /** Whether the finger has moved far enough to mean it. */
  readonly pulled: () => boolean;
}

/** A finger never lies still. Up to this many pixels it is a tap. */
const TAP_PX = 6;

/** The point under the finger on the plane that faces the camera and goes through `through`. */
const pointAtDepth = (point: ScreenPoint, view: View, through: Vec3): Vec3 | null => {
  const facing = view.camera.getWorldDirection(new Vector3());
  const plane = new Plane().setFromNormalAndCoplanarPoint(facing, new Vector3(...through));
  const hit = rayThrough(point, view).ray.intersectPlane(plane, new Vector3());
  return hit === null ? null : [hit.x, hit.y, hit.z];
};

export const createGrip = (
  held: PickTarget,
  bone: { readonly start: Vec3; readonly end: Vec3 },
  from: ScreenPoint,
): Grip => {
  let pulled = false;
  return {
    pullTo: (point, view): Pull | null => {
      pulled ||= Math.hypot(point.x - from.x, point.y - from.y) >= TAP_PX;
      const target = pulled ? pointAtDepth(point, view, bone.end) : null;
      return target === null ? null : { ...held, pivot: bone.start, target };
    },
    pulled: () => pulled,
  };
};
