import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@asanakit': resolve(here, 'src'),
      // Editor tests read the real bundled library from disk - same data, no mocks.
      'virtual:asanakit-poses': resolve(here, 'tests/editor/virtual-poses-node.ts'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Only a guard against hangs, not a speed check: on a loaded or old machine the tests that
    // reload the whole library per page load take longer than the default 5 seconds.
    testTimeout: 30_000,
    globalSetup: ['tests/global-setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'editor/app/**/*.{ts,tsx}'],
      // Barrels only re-export. src/cli/index.ts is real wiring, so it counts.
      exclude: ['src/index.ts', 'src/!(cli|library)/**/index.ts', '**/*.d.ts'],
      reporter: [[resolve(here, 'scripts/coverage-folders.cjs'), {}], 'html'],
      // One floor per area, the measured value rounded down. Raise, never lower.
      thresholds: {
        'src/{*.ts,!(cli)/**/*.ts}': { lines: 94, functions: 94, branches: 90, statements: 94 },
        'editor/app/**': { lines: 29, functions: 78, branches: 87, statements: 29 },
        'src/cli/**': { lines: 0, functions: 16, branches: 16, statements: 0 },
      },
    },
  },
});
