import { canonicalPose, contentHash, parsePose, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import type { Plugin } from 'vite';
import { libraryPose } from '../src/engine/library.js';
import { earlierHashes } from '../src/engine/read-library.js';
import { bundledText } from './store-documents.js';

/** The hash that the Library has for this asana now. */
export const listed = (id: string): string => {
  const pose = libraryPose(id);
  if (pose === undefined) throw new Error(`the library has no asana "${id}"`);
  return pose.hash;
};

const now = parsePose(bundledText('halasana'));
/** With the legs in the air, as somebody could have drawn it before. */
const before: PoseSpec = { ...now, figure: { ...now.figure, joints: { ...now.figure.joints, thighL: { flex: 80 }, thighR: { flex: 80 } } } };

/** A drawing that the Library had once, as the site serves it. The Library of the tests has it, whatever its real history is. */
export const olderAsana = { id: 'halasana', hash: await contentHash(before), text: canonicalPose(before) } as const;

const history = { [olderAsana.id]: [olderAsana.hash, ...earlierHashes[olderAsana.id] ?? []] };

// The tests in Node read the Library themselves.
Object.assign(earlierHashes, history);

/** The same for a Studio that is built for the tests in a browser: it knows of the older drawing, and its site has the file. */
export const withOlderAsana = (): Plugin => ({
  name: 'an-older-asana',
  transform: (code, id) => (id.endsWith('src/engine/read-library.ts') ? `${code}Object.assign(earlierHashes, ${JSON.stringify(history)});\n` : null),
  generateBundle(): void {
    this.emitFile({ type: 'asset', fileName: revisionPath(olderAsana.hash), source: olderAsana.text });
  },
});
