/** The model files in Node: the same export as in a browser, with the one thing Node lacks put in place first. */
import type { Skeleton } from '@franzenzenhofer/asanakit-engine';
import * as browser from '../gltf.js';
import type { FigureSceneOptions } from '../scene-options.js';
import { installFileReader } from './file-reader.js';

/** A solved skeleton as a binary GLB: one file any 3D viewer can orbit and zoom. */
export const exportGlb = (skeleton: Skeleton, options?: FigureSceneOptions): Promise<Uint8Array<ArrayBuffer>> => {
  installFileReader();
  return browser.exportGlb(skeleton, options);
};

/** The same scene as embedded-buffer glTF JSON, for debugging and diffing. */
export const exportGltf = (skeleton: Skeleton, options?: FigureSceneOptions): Promise<string> => {
  installFileReader();
  return browser.exportGltf(skeleton, options);
};
