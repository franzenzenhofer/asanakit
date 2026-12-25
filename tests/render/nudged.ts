/** A skeleton moved by next to nothing, for tests of what must not jump. */
import type { Skeleton, Vec3 } from '@franzenzenhofer/asanakit-engine';

/** In statures: what rounding an angle in a file moves at most, and nothing anybody can see. */
const NUDGE = 1e-6;

export const nudged = (skeleton: Skeleton): Skeleton => {
  let next = 0;
  const share = (): number => {
    next += 1;
    return Math.sin(next * 12.9898);
  };
  const point = ([x, y, z]: Vec3): Vec3 => [x + NUDGE * share(), y + NUDGE * share(), z + NUDGE * share()];
  const bones = Object.fromEntries(
    Object.entries(skeleton.bones).map(([id, bone]) => [id, { ...bone, start: point(bone.start), end: point(bone.end) }]),
  ) as Skeleton['bones'];
  return { ...skeleton, bones };
};
