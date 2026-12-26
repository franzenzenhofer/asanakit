import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

/** The tests of the repository that need a browser. They run in Node and drive Chromium through Playwright, as those of the Studio do. */
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'repo in a browser',
    include: ['tests/**/*.browser.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
