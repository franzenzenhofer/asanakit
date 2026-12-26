import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defaultClientConditions, defineConfig } from 'vite';
import { breakpointsPlugin } from './postcss-breakpoints.js';
import { libraryPlugin } from './vite-plugin-library.js';
import { offlinePlugin } from './vite-plugin-offline.js';

const folder = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/**
 * The new Studio in src/, while the one in app/ is the one that is deployed.
 * It has a page, a folder and a port of its own, so nothing of it can reach the live site.
 */
export default defineConfig({
  root: folder('src'),
  // What the deployed site serves as it is, such as the schemas, belongs to the new one too.
  publicDir: folder('public'),
  plugins: [libraryPlugin(), preact(), offlinePlugin()],
  // The name of a package leads to its source, not to its last build.
  resolve: { conditions: ['asanakit-source', ...defaultClientConditions] },
  css: { postcss: { plugins: [breakpointsPlugin] } },
  build: { outDir: folder('../../dist/studio-next'), emptyOutDir: true, target: 'es2022' },
  server: { port: 5184 },
});
