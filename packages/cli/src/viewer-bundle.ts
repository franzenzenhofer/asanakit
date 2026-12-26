import { createRequire } from 'node:module';
import { readInputText } from './inputs.js';

const BUNDLE = '@franzenzenhofer/asanakit-three/viewer.bundle.js';

/** The script that a viewer page carries, found the way `from` finds its packages. */
export const readViewerBundle = async (from: string = import.meta.url): Promise<string> => {
  try {
    return await readInputText(createRequire(from).resolve(BUNDLE));
  } catch (cause) {
    throw new Error(`Cannot read ${BUNDLE}. In the repository, build it with: npm run build -w packages/three`, { cause });
  }
};
