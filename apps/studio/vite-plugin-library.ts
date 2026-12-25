import { fileURLToPath } from 'node:url';
import type { Plugin, ViteDevServer } from 'vite';
// By path: Vite reads this file with plain Node, where the names of the packages lead to their last build.
import { buildWholeLibrary, type BuiltLibrary } from '../../packages/engine/src/library/index.js';
import { indexModule } from '../../packages/library/scripts/build-index.js';
import { POSES_FOLDER, readFiles } from '../../packages/library/src/read-files.js';

const LIBRARY = '@franzenzenhofer/asanakit-library';
const LIBRARY_SOURCE = fileURLToPath(new URL('../../packages/library/src/index.ts', import.meta.url));

/** The bundled library as it is on disk now. A problem in it is an error, so no build can leave a pose out. */
export const currentLibrary = (files = readFiles()): BuiltLibrary => buildWholeLibrary(files, 'the bundled library');

const currentIndex = (): string => {
  const files = readFiles();
  currentLibrary(files);
  return indexModule(files);
};

const reloadOnChange = (server: ViteDevServer): void => {
  server.watcher.add(POSES_FOLDER);
  server.watcher.on('all', (_event, path) => {
    const index = path.startsWith(POSES_FOLDER) ? server.moduleGraph.getModuleById(LIBRARY_SOURCE) : undefined;
    if (index !== undefined) void server.reloadModule(index);
  });
};

/**
 * Gives the app the text of the bundled files. The source of the library
 * package reads its folder, which a browser cannot do. So the app gets the
 * module that the package is built to, made from the files at this moment.
 */
export const libraryPlugin = (): Plugin => ({
  name: 'asanakit-library',
  enforce: 'pre',
  resolveId: (source) => (source === LIBRARY ? LIBRARY_SOURCE : null),
  load: (id) => (id === LIBRARY_SOURCE ? currentIndex() : null),
  configureServer: reloadOnChange,
});
