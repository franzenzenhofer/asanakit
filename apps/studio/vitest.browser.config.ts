import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * The tests that need a browser: `npm run test:browser`. Vitest runs them in Node, and they drive Chromium through
 * Playwright, so that one test can hold several tabs, close the browser or limit its storage.
 */
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'studio in a browser',
    include: ['src/**/*.browser.test.ts', 'tests/**/*.browser.test.ts'],
    environment: 'node',
    globalSetup: ['tests/browser/setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Vitest gives up after one second, which a busy machine needs for one page.
    expect: { poll: { timeout: 10_000 } },
  },
});
