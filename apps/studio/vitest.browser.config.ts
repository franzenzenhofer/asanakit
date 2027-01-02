import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

/** The packages are taken from their source, never from a build that may be old. */
const resolve = { conditions: ['asanakit-source', ...defaultServerConditions] };

/** What WebKit goes through: the building blocks, the ways of a teacher through the whole app, and the watch over the policy. */
const IN_WEBKIT = ['src/kit/kit.browser.test.ts', 'tests/browser/policy.browser.test.ts', 'tests/scenarios/*.browser.test.ts'];

/**
 * The tests that need a browser: `npm run test:browser`. Vitest runs them in Node, and they drive Chromium through
 * Playwright, so that one test can hold several tabs, close the browser or limit its storage.
 */
export default defineConfig({
  ssr: { resolve },
  // Vitest loads the global setup, which builds the Studio, in an environment of its own.
  environments: { __vitest__: { resolve } },
  test: {
    name: 'studio in a browser',
    include: process.env['BROWSER_ENGINE'] === 'webkit' ? IN_WEBKIT : ['src/**/*.browser.test.ts', 'tests/**/*.browser.test.ts'],
    environment: 'node',
    globalSetup: ['tests/browser/setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Vitest gives up after one second, which a busy machine needs for one page.
    expect: { poll: { timeout: 10_000 } },
  },
});
