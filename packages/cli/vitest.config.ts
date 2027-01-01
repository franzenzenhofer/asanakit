import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// The tests run on the source of every package, so nothing has to be built. What needs the viewer bundle is in tests/cli.
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'cli',
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Only a guard against hangs: some tests start the command line, npm or the compiler.
    testTimeout: 30_000,
    // A worker that never pauses cannot answer the test runner, which gives up after a minute.
    setupFiles: ['../../tests/pause.ts'],
  },
});
