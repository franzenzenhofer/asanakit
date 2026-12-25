import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Tests run on the source of the packages, never on a build that may be old.
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  resolve: {
    alias: { '@asanakit': resolve(here, 'packages/engine/src') },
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
      include: ['packages/*/src/**/*.ts', 'editor/app/**/*.{ts,tsx}'],
      // The viewer's wiring needs WebGL and a page, which Node has not; what it wires is in packages/three/src/viewer/.
      // Barrels only re-export. packages/cli/src/bin.ts is real wiring, so it counts.
      exclude: ['packages/cli/src/index.ts', 'packages/cli/src/physics.ts', 'packages/engine/src/**/index.ts', 'packages/physics/src/index.ts', 'packages/three/src/index.ts', 'packages/three/src/viewer.ts', '**/*.d.ts', '**/*.test.ts'],
      reporter: [[resolve(here, 'scripts/coverage-folders.cjs'), {}], 'html'],
      // One floor per area, the measured value rounded down. Raise, never lower.
      thresholds: {
        'packages/engine/src/**': { lines: 98, functions: 95, branches: 93, statements: 98 },
        'packages/physics/src/**': { lines: 100, functions: 100, branches: 100, statements: 100 },
        'packages/three/src/**': { lines: 98, functions: 100, branches: 92, statements: 98 },
        'editor/app/**': { lines: 29, functions: 78, branches: 87, statements: 29 },
        'packages/cli/src/**': { lines: 12, functions: 52, branches: 73, statements: 12 },
      },
    },
  },
});
