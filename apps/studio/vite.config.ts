import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defaultClientConditions, defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { libraryPlugin } from './vite-plugin-library.js';
import { poseCountPlugin } from './vite-plugin-pose-count.js';

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: here,
  plugins: [
    preact(),
    libraryPlugin(),
    poseCountPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      // In the page itself: as a file it would be the one script without a content hash.
      injectRegister: 'inline',
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        // The schemas are files for other programs, no part of the app. The versions of the poses are fetched one by one.
        globIgnores: ['schema/**', 'revisions/**', 'assets/404.html'],
        maximumFileSizeToCacheInBytes: 4_000_000,
        // Without this, a stale worker can go on serving an index.html whose
        // hashed assets we have already deleted from the server - and the app
        // boots to a white screen. Take the old caches with the old worker.
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // Never answer a request for a hashed chunk with the app shell. Pages
        // serves index.html for anything it does not have, and a worker that
        // caches THAT as if it were the JS will hand it back forever.
        // A schema or a version of a pose opened in the browser is the file itself, not the app either.
        navigateFallbackDenylist: [/^\/assets\//, /^\/schema\//, /^\/revisions\//],
      },
      manifest: {
        name: 'asanakit Studio',
        short_name: 'asanakit',
        description: 'Create perfect asanas, compose printable practice sheets, explore every pose in 3D.',
        theme_color: '#fbfaf7',
        background_color: '#fbfaf7',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  resolve: {
    // The name of a package leads to its source, not to its last build.
    conditions: ['asanakit-source', ...defaultClientConditions],
  },
  build: {
    outDir: resolve(here, '../../dist/editor'),
    emptyOutDir: true,
    target: 'es2022',
  },
  server: { port: 5183 },
});
