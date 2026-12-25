import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// The tests need the engine and this package, both from source: no build, no bundled poses.
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'physics',
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
