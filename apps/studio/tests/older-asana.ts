import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { libraryPose } from '../src/engine/library.js';
import { earlierHashes } from '../src/engine/read-library.js';

/** The hash that the Library has for this asana now. */
export const listed = (id: string): string => {
  const pose = libraryPose(id);
  if (pose === undefined) throw new Error(`the library has no asana "${id}"`);
  return pose.hash;
};

const [hash] = earlierHashes['halasana'] ?? [];
if (hash === undefined) throw new Error('the library has no older drawing of "halasana"');

/** A drawing that the Library had once, as the site serves it. */
export const olderAsana = {
  id: 'halasana', hash,
  text: readFileSync(fileURLToPath(new URL(`../../../packages/library/${revisionPath(hash)}`, import.meta.url)), 'utf8'),
} as const;
