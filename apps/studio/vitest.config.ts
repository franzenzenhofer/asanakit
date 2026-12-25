import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// The tests run on the source of every package. Only tests/build.test.ts builds something: the Studio itself.
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'studio',
    include: ['app/**/*.test.ts', 'src/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
    // Only a guard against hangs: the tests that load the whole library again per page load take a while on an old machine.
    testTimeout: 30_000,
  },
});
