import type { HashedPose } from '../engine/library.js';

export const findAsana = (poses: ReadonlyMap<string, HashedPose>, id: string): HashedPose => {
  const found = poses.get(id);
  if (found === undefined) throw new Error(`The library has no asana "${id}".`);
  return found;
};
