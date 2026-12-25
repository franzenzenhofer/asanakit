import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Tests run on the source of the packages, never on a build that may be old.
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  resolve: {
    alias: {
      '@asanakit/export3d': resolve(here, 'src/export3d'),
      '@asanakit/three': resolve(here, 'src/three'),
      '@asanakit': resolve(here, 'packages/engine/src'),
      // Editor tests read the real bundled library from disk - same data, no mocks.
      'virtual:asanakit-poses': resolve(here, 'tests/editor/virtual-poses-node.ts'),
    },
  },
  test: {
    projects: [
      // Every package brings its own tests and can run them alone: `npm test -w packages/engine`.
      'packages/*/vitest.config.ts',
      {
        extends: true,
        test: {
          name: 'repo',
          include: ['tests/**/*.test.ts'],
          environment: 'node',
          // Only a guard against hangs, not a speed check: on a loaded or old machine the tests that
          // reload the whole library per page load take longer than the default 5 seconds.
          testTimeout: 30_000,
          globalSetup: ['tests/global-setup.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'src/**/*.ts', 'editor/app/**/*.{ts,tsx}'],
      // Barrels only re-export. src/cli/index.ts is real wiring, so it counts.
      exclude: ['packages/engine/src/**/index.ts', 'src/index.ts', 'src/!(cli|library)/**/index.ts', '**/*.d.ts', '**/*.test.ts'],
      reporter: [[resolve(here, 'scripts/coverage-folders.cjs'), {}], 'html'],
      // One floor per area, the measured value rounded down. Raise, never lower.
      thresholds: {
        'packages/engine/src/**': { lines: 98, functions: 95, branches: 93, statements: 98 },
        // The engine together with the outputs still under src: the branches of the outputs alone are at 87.
        '{packages/engine/src/**/*.ts,src/!(cli)/**/*.ts}': { lines: 94, functions: 94, branches: 90, statements: 94 },
        'editor/app/**': { lines: 29, functions: 78, branches: 87, statements: 29 },
        'src/cli/**': { lines: 0, functions: 16, branches: 16, statements: 0 },
      },
    },
  },
});
