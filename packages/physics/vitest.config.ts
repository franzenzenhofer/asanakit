import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// The tests need the engine and this package, both from source: no build, no bundled poses.
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'physics',
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Only stops a test that hangs: a busy machine must not turn a healthy one red.
    testTimeout: 30_000,
    // A worker that never pauses cannot answer the test runner, which gives up after a minute.
    setupFiles: ['../../tests/pause.ts'],
  },
});
