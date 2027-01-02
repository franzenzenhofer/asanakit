import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// The tests run on the source of every package. Only the script of the 3D viewer has to be built, and that is done before they start.
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'cli',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
    // Only a guard against hangs: some tests start the command line, npm or the compiler.
    testTimeout: 30_000,
    // A worker that never pauses cannot answer the test runner, which gives up after a minute.
    globalSetup: ['../../tests/viewer-bundle.ts'],
    setupFiles: ['../../tests/pause.ts'],
  },
});
