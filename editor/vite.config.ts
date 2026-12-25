import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defaultClientConditions, defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { libraryPlugin } from './vite-plugin-library.js';
import { poseCountPlugin } from './vite-plugin-pose-count.js';

const here = dirname(fileURLToPath(import.meta.url));
const engineSrc = resolve(here, '../packages/engine/src');
/** The 3D scene and the GLB export, which are not in a package of their own yet. */
const outputsSrc = resolve(here, '../src');
const sourceFolders = [engineSrc, outputsSrc];

const isSource = (path: string): boolean => sourceFolders.some((folder) => path.startsWith(folder));

/** The engine uses ESM `.js` specifiers on TS sources; map them for Vite. */
const engineTsResolver = (): Plugin => ({
  name: 'asanakit-engine-ts',
  resolveId(source, importer): string | null {
    if (importer === undefined || !source.endsWith('.js')) return null;
    if (!source.startsWith('.') && !isSource(source)) return null;
    const absolute = source.startsWith('.') ? resolve(dirname(importer), source) : source;
    if (!isSource(absolute)) return null;
    const ts = absolute.replace(/\.js$/, '.ts');
    return existsSync(ts) ? ts : null;
  },
});

export default defineConfig({
  root: here,
  plugins: [
    preact(),
    engineTsResolver(),
    libraryPlugin(),
    poseCountPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      // In the page itself: as a file it would be the one script without a content hash.
      injectRegister: 'inline',
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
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
        navigateFallbackDenylist: [/^\/assets\//],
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
    // src/three and src/export3d import the engine by its name: take its source, not its build.
    conditions: ['asanakit-source', ...defaultClientConditions],
    // The first match wins, so the folder of the engine comes last.
    alias: [
      { find: '@asanakit/export3d', replacement: resolve(outputsSrc, 'export3d') },
      { find: '@asanakit/three', replacement: resolve(outputsSrc, 'three') },
      { find: '@asanakit', replacement: engineSrc },
    ],
  },
  build: {
    outDir: resolve(here, '../dist/editor'),
    emptyOutDir: true,
    target: 'es2022',
  },
  server: { port: 5183 },
});
