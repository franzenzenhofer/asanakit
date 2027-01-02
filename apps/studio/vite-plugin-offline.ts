import type { Plugin } from 'vite';
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa';
import { readPaper } from './design-paper.js';

/** For the home screen. */
const manifest = (): Partial<ManifestOptions> => ({
  name: 'asanakit Studio',
  short_name: 'asanakit',
  description: 'Open an asana or a whole practice sheet, change it, print it and share it.',
  theme_color: readPaper(),
  background_color: readPaper(),
  display: 'standalone',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
});

/** What belongs to the site and not to the app. `src/worker/sw.ts` keeps a version of an asana when somebody opens it. */
const NOT_THE_APP = ['schema/**', 'revisions/**', '404.html', '404.css', 'robots.txt', 'sitemap.xml', 'llms.txt', 'link-preview.png', '_headers'];

/** The plugin puts this one into the list itself. */
const MANIFEST = 'manifest.webmanifest';

/** Builds `src/worker/sw.ts` to `/sw.js` and writes the list of everything that was built into it. */
export const offlinePlugin = (): Plugin[] => VitePWA({
  strategies: 'injectManifest',
  srcDir: 'worker',
  filename: 'sw.ts',
  // The Studio asks for the worker itself, once its first page is drawn.
  injectRegister: false,
  manifest: manifest(),
  manifestFilename: MANIFEST,
  // The icons are in the list as files already.
  includeManifestIcons: false,
  injectManifest: {
    globPatterns: ['**/*'],
    rollupFormat: 'iife',
    globIgnores: [...NOT_THE_APP, MANIFEST],
    // A larger file would be left out with no more than a warning.
    maximumFileSizeToCacheInBytes: Number.MAX_SAFE_INTEGER,
  },
});
