import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview, type Plugin } from 'vite';
import type { TestProject } from 'vitest/node';
import { withOlderAsana } from '../older-asana.js';
import { SITE_HEADERS } from '../site-headers.js';
import { FOREIGN_HOST } from './chromium.js';
import { launch } from './engine.js';

const inStudio = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url));

/** Modules that a test calls inside the page. Each is built beside the app, as `/<name>.js`, with its exports. */
const MODULES = {
  objects: inStudio('src/store/objects.ts'),
  db: inStudio('src/store/db.ts'),
  session: inStudio('src/store/session.ts'),
  'draft-session': inStudio('src/store/draft-session.ts'),
  recent: inStudio('src/store/recent.ts'),
  news: inStudio('src/store/news.ts'),
  codec: inStudio('src/share/codec.ts'),
  export: inStudio('src/share/export.ts'),
};

/** Builds the Studio with these modules beside it. A plugin can make it another version. */
export const buildStudio = async (outDir: string, plugins: readonly Plugin[] = []): Promise<void> => {
  // Vitest calls it "test", and Vite would build a page for developers.
  process.env['NODE_ENV'] = 'production';
  await build({
    configFile: inStudio('vite.config.ts'),
    logLevel: 'error',
    plugins: [withOlderAsana(), ...plugins],
    build: {
      outDir,
      rollupOptions: {
        input: { index: inStudio('src/index.html'), kit: inStudio('src/kit/index.html'), ...MODULES },
        preserveEntrySignatures: 'strict',
        output: { entryFileNames: ({ name }) => (name in MODULES ? '[name].js' : 'assets/[name]-[hash].js') },
      },
    },
  });
};

/** Builds the Studio once for all browser tests and serves it. Without a browser the run ends here, with the reason. */
export const setup = async (project: TestProject): Promise<() => Promise<void>> => {
  await (await launch()).close();
  const folder = await mkdtemp(join(tmpdir(), 'studio-browser-'));
  const outDir = join(folder, 'out');
  await buildStudio(outDir);
  // Without the worker, which would answer before a test that stands in for the site can. update.browser.test.ts has a site of its own.
  await rm(join(outDir, 'sw.js'));
  const server = await preview({
    configFile: false, logLevel: 'warn', build: { outDir }, preview: { host: '127.0.0.1', port: 0, allowedHosts: [FOREIGN_HOST], headers: SITE_HEADERS },
  });
  project.provide('port', (server.httpServer.address() as AddressInfo).port);
  return async () => {
    await server.close();
    await rm(folder, { recursive: true, force: true });
  };
};
