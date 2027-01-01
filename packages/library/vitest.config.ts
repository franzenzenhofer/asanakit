import { defineConfig } from 'vitest/config';

// The tests need nothing but the library: no build and no engine.
export default defineConfig({
  test: {
    name: 'library',
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Only stops a test that hangs: a busy machine must not turn a healthy one red.
    testTimeout: 30_000,
    // A worker that never pauses cannot answer the test runner, which gives up after a minute.
    setupFiles: ['../../tests/pause.ts'],
  },
});
