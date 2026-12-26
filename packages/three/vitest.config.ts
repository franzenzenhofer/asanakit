import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// The tests need the engine and this package, both from source: no build, no viewer bundle, no bundled poses.
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'three',
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Only stops a test that hangs: a busy machine must not turn a healthy one red.
    testTimeout: 30_000,
    // A scene costs a lot of rays, and a worker that never pauses cannot answer the test runner.
    setupFiles: ['../../tests/pause.ts'],
  },
});
