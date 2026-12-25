/** A figure as a model file. Runs as it is in a browser; Node goes through `node/index.ts`. */
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type { Skeleton } from '@franzenzenhofer/asanakit-engine';
import { buildFigureScene } from './scene.js';
import type { FigureSceneOptions } from './scene-options.js';

const exportScene = async (
  skeleton: Skeleton,
  options: FigureSceneOptions,
  format: { readonly binary: boolean },
): Promise<ArrayBuffer | object> => {
  if (!('FileReader' in globalThis)) {
    throw new Error('No FileReader here. In Node, import the export from "@franzenzenhofer/asanakit-three/node".');
  }
  return new GLTFExporter().parseAsync(buildFigureScene(skeleton, options), format);
};

/** A solved skeleton as a binary GLB: one file any 3D viewer can orbit and zoom. */
export const exportGlb = async (
  skeleton: Skeleton,
  options: FigureSceneOptions = {},
): Promise<Uint8Array<ArrayBuffer>> => {
  const result = await exportScene(skeleton, options, { binary: true });
  if (!(result instanceof ArrayBuffer)) throw new Error('GLTFExporter did not return a binary buffer');
  return new Uint8Array(result);
};

/** The same scene as embedded-buffer glTF JSON, for debugging and diffing. */
export const exportGltf = async (skeleton: Skeleton, options: FigureSceneOptions = {}): Promise<string> => {
  const result = await exportScene(skeleton, options, { binary: false });
  if (result instanceof ArrayBuffer) throw new Error('GLTFExporter returned binary for a JSON export');
  return `${JSON.stringify(result, null, 2)}\n`;
};
