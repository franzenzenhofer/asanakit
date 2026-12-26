import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin, ViteDevServer } from 'vite';
// By path: Vite reads this file with plain Node, where the names of the packages lead to their last build.
import { contentHash, isVariation } from '../../packages/engine/src/format/index.js';
import { buildWholeLibrary, readLibrary, type BuiltLibrary, type LibraryFile } from '../../packages/engine/src/library/index.js';
import { packSheet } from '../../packages/engine/src/sheet/index.js';
import { indexModule } from '../../packages/library/scripts/build-index.js';
import { POSES_FOLDER, readFiles } from '../../packages/library/src/read-files.js';
import { revisionPath } from '../../packages/library/src/revisions.js';

const LIBRARY = '@franzenzenhofer/asanakit-library';
const LIBRARY_SOURCE = fileURLToPath(new URL('../../packages/library/src/index.ts', import.meta.url));

/** In Node this module reads the library itself. The app gets what it would have read. */
const READ_LIBRARY = fileURLToPath(new URL('./src/engine/read-library.ts', import.meta.url));

/** A file of the library package, by its path in there. */
const packageFile = (path: string): string => fileURLToPath(new URL(`../../packages/library/${path}`, import.meta.url));

/** By the id of a pose the hashes of all its versions, oldest first. */
const revisions = (): Readonly<Record<string, readonly string[]>> =>
  JSON.parse(readFileSync(packageFile('revisions/index.json'), 'utf8')) as Readonly<Record<string, readonly string[]>>;

/** The path of every version of a pose, on the site the same as in the package. */
const revisionPaths = (): readonly string[] => Object.values(revisions()).flat().map(revisionPath);

/** Those that are not the present one of a pose, as `read-library.ts` has them. */
const earlierHashes = (present: ReadonlySet<string>): Readonly<Record<string, readonly string[]>> => Object.fromEntries(
  Object.entries(revisions()).map(([id, hashes]) => [id, hashes.filter((hash) => !present.has(hash))] as const).filter(([, hashes]) => hashes.length > 0));

/** The bundled library as it is on disk now. A problem in it is an error, so no build can leave a pose out. */
export const currentLibrary = (files = readFiles()): BuiltLibrary => buildWholeLibrary(files, 'the bundled library');

const currentIndex = (): string => {
  const files = readFiles();
  currentLibrary(files);
  return indexModule(files);
};

/** The exports of `src/engine/read-library.ts`, made while the app is built. Any problem in a file is an error and ends the build. */
export const readForStudio = async (files: readonly LibraryFile[] = readFiles()): Promise<string> => {
  const library = await readLibrary(files, 'the bundled library');
  const { poses, posesAsWritten, sheets } = library;
  const hashed = await Promise.all([...poses.values()].map(async (pose) => ({ pose, hash: await contentHash(pose) })));
  const exported = {
    poses: hashed,
    variations: [...posesAsWritten.values()].filter(isVariation),
    sheets: await Promise.all([...sheets.values()].map((sheet) => packSheet(sheet, 'pins', library))),
    earlierHashes: earlierHashes(new Set(hashed.map(({ hash }) => hash))),
  };
  // A browser reads JSON in a text faster than the same as a program.
  return `export const { ${Object.keys(exported).join(', ')} } = JSON.parse(${JSON.stringify(JSON.stringify(exported))});\n`;
};

const reloadOnChange = (server: ViteDevServer): void => {
  server.watcher.add(POSES_FOLDER);
  server.watcher.on('all', (_event, path) => {
    if (!path.startsWith(POSES_FOLDER)) return;
    for (const id of [LIBRARY_SOURCE, READ_LIBRARY]) {
      const made = server.moduleGraph.getModuleById(id);
      if (made !== undefined) void server.reloadModule(made);
    }
  });
};

/** While somebody works on the app, an unknown version is a 404 as on the site, and not the page of the app. */
const serveRevisions = (server: ViteDevServer): void => {
  server.middlewares.use('/revisions', ({ url = '' }, response) => {
    const path = `revisions${url}`;
    if (!revisionPaths().includes(path)) {
      response.statusCode = 404;
      response.end();
      return;
    }
    response.setHeader('content-type', 'application/json');
    response.end(readFileSync(packageFile(path)));
  });
};

/**
 * Gives the app the text of the bundled files. The source of the library
 * package reads its folder, which a browser cannot do. So the app gets the
 * module that the package is built to, made from the files at this moment.
 * It also gets the asanas and sheets as they were read here, see `readForStudio`.
 * The versions of the poses are files beside the app, because a sheet asks for few of them.
 */
export const libraryPlugin = (): Plugin => ({
  name: 'asanakit-library',
  enforce: 'pre',
  resolveId: (source) => (source === LIBRARY ? LIBRARY_SOURCE : null),
  load: (id): Promise<string> | string | null => {
    if (id === READ_LIBRARY) return readForStudio();
    return id === LIBRARY_SOURCE ? currentIndex() : null;
  },
  configureServer(server): void {
    reloadOnChange(server);
    serveRevisions(server);
  },
  generateBundle(): void {
    for (const path of revisionPaths()) this.emitFile({ type: 'asset', fileName: path, source: readFileSync(packageFile(path)) });
  },
});
