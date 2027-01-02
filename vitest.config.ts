import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

const here = dirname(fileURLToPath(import.meta.url));

/** One of several machines that share the tests out. It covers a part, so the floors are held where the parts come together. */
const isPart = process.argv.some((word) => word.startsWith('--shard'));

export default defineConfig({
  // Tests run on the source of the packages, never on a build that may be old.
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    projects: [
      // Every package and the Studio bring their own tests and can run them alone: `npm test -w packages/engine`.
      'packages/*/vitest.config.ts',
      'apps/*/vitest.config.ts',
      {
        extends: true,
        test: {
          name: 'repo',
          include: ['tests/**/*.test.ts'],
          // Those that need a browser have a command of their own, see vitest.browser.config.ts.
          exclude: ['tests/**/*.browser.test.ts'],
          environment: 'node',
          // Only a guard against hangs, not a speed check: on a loaded or old machine the tests that
          // reload the whole library per page load take longer than the default 5 seconds.
          testTimeout: 30_000,
          globalSetup: ['tests/global-setup.ts'],
          setupFiles: ['tests/pause.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'apps/studio/src/**/*.{ts,tsx}'],
      // The viewer's wiring needs WebGL and a page, which Node has not; what it wires is in packages/three/src/viewer/.
      // Barrels only re-export. packages/cli/src/bin.ts is real wiring, so it counts.
      // The files of the store that ask IndexedDB, the last backup and the settings among them, and the session that stands on them, run in Chromium: `npm run test:browser`, in CI on every push.
      // So does the live page of the builder, which is laid out in a worker, the check of the body, which has one too, and what opens a sheet, an asana or a collection from the store or from the memory of the tab for a screen, and leaves it,
      // what a drag reads from the laid out page, and what a finger pulls in the figure.
      // So do the files that make a picture or a PDF and hand it over: they need a canvas, a font loader and downloads.
      // So does what Back does, which needs the history of a page. And so does the worker of the Studio.
      exclude: ['apps/studio/src/worker/sw.ts', 'apps/studio/src/go-back.ts', 'apps/studio/src/store/{autosave,backup,choose-style,chosen,db,draft-session,drafts,first-object,news,objects,opened,persist,recent,session,settings,sheet-asana,trash,versions}.ts', 'apps/studio/src/engine/{ask-newest,body-worker,live-body,live-paper,paper-worker,pdf}.ts', 'apps/studio/src/ui/reorder-page.ts', 'apps/studio/src/screens/builder/{open-sheet,open-step-asana,workbench}.ts', 'apps/studio/src/screens/editor/{open-work,panels,pull}.ts', 'apps/studio/src/screens/asana/spread.ts', 'apps/studio/src/screens/collection/{collection-cover,open-collection}.ts', 'apps/studio/src/screens/work/{arrived,leaving,way}.ts', 'apps/studio/src/screens/sheet/load-sheet.ts', 'apps/studio/src/share/{export,picture,save-file}.ts', 'packages/cli/src/index.ts', 'packages/cli/src/physics.ts', 'packages/engine/src/**/index.ts', 'packages/pdf/src/index.ts', 'packages/physics/src/index.ts', 'packages/three/src/index.ts', 'packages/three/src/viewer.ts', '**/*.d.ts', '**/*.test.ts'],
      reporter: [[resolve(here, 'scripts/coverage-folders.cjs'), {}], 'html'],
      // One floor per area, the measured value rounded down. Raise, never lower.
      thresholds: isPart ? {} : {
        'packages/engine/src/**': { lines: 98, functions: 95, branches: 93, statements: 98 },
        // What is left are defaults that only the types ask for.
        'packages/pdf/src/**': { lines: 100, functions: 100, branches: 97, statements: 100 },
        'packages/physics/src/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
        'packages/three/src/**': { lines: 98, functions: 100, branches: 92, statements: 98 },
        // Logic only: what the .tsx files show is checked in a browser.
        'apps/studio/src/**/*.ts': { lines: 90, functions: 83, branches: 100, statements: 90 },
        'packages/cli/src/**': { lines: 89, functions: 92, branches: 92, statements: 89 },
      },
    },
  },
});
