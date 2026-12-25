import { parsePose, type PoseSources, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import type { SavedPose } from './collection.js';
import { library } from './library.js';

/** The poses this teacher has: their own, each read when a sheet asks for it, and the bundled library. */
export const poseSources = (ownPoses: readonly SavedPose[]): PoseSources => {
  const texts = new Map(ownPoses.map((saved) => [saved.id, saved.yaml]));
  return {
    own: {
      has: (id) => texts.has(id),
      get: (id): PoseSpec | undefined => {
        const text = texts.get(id);
        return text === undefined ? undefined : parsePose(text, id);
      },
    },
    library: library().poses,
  };
};
