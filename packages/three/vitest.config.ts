import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// The tests need the engine and this package, both from source: no build, no viewer bundle, no bundled poses.
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: {
    name: 'three',
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
