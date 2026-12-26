import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defaultClientConditions, defineConfig } from 'vite';
import { breakpointsPlugin } from './postcss-breakpoints.js';
import { libraryPlugin } from './vite-plugin-library.js';
import { offlinePlugin } from './vite-plugin-offline.js';
import { screenFontsPlugin } from './vite-plugin-screen-fonts.js';
import { siteTextsPlugin } from './vite-plugin-site-texts.js';

const folder = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: folder('src'),
  publicDir: folder('public'),
  plugins: [libraryPlugin(), siteTextsPlugin(), screenFontsPlugin(), preact(), offlinePlugin()],
  // The name of a package leads to its source, not to its last build.
  resolve: { conditions: ['asanakit-source', ...defaultClientConditions] },
  css: { postcss: { plugins: [breakpointsPlugin] } },
  build: { outDir: folder('../../dist/studio'), emptyOutDir: true, target: 'es2022' },
  server: { port: 5183 },
});
