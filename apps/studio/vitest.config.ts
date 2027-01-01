import { defaultServerConditions } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

// The tests run on the source of every package. Only tests/build.test.ts builds something: the Studio itself.
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'studio',
    // Those that need a browser have a command of their own, see vitest.browser.config.ts.
    exclude: [...configDefaults.exclude, '{src,tests}/**/*.browser.test.ts'],
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
    // Only a guard against hangs: the tests that load the whole library again per page load take a while on an old machine.
    testTimeout: 30_000,
    // A worker that never pauses cannot answer the test runner, which gives up after a minute.
    setupFiles: ['../../tests/pause.ts'],
  },
});
