/** What a browser and Node share. In Node, take the model files from `@franzenzenhofer/asanakit-three/node`. */

// A solved figure as a model file: for the Studio's download.
export { exportGlb, exportGltf } from './gltf.js';
export type { FigureSceneOptions } from './scene-options.js';

// A solved figure as a page of its own that works offline: for the CLI and for programs that write such pages.
export {
  buildShowcaseHtml, buildViewerHtml,
  type PageOptions, type ShowcaseEntry, type ShowcasePageOptions, type ViewerPageOptions,
} from './html.js';
