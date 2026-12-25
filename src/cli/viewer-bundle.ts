import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const BUNDLE = '@franzenzenhofer/asanakit-three/viewer.bundle.js';

/** The script that a viewer page carries, found the way `from` finds its packages. */
export const readViewerBundle = async (from: string = import.meta.url): Promise<string> => {
  try {
    return await readFile(createRequire(from).resolve(BUNDLE), 'utf8');
  } catch (cause) {
    throw new Error(`Cannot read ${BUNDLE}. In the repository, build it with: npm run build -w packages/three`, { cause });
  }
};
