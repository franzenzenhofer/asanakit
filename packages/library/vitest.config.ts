import { defineConfig } from 'vitest/config';

// The tests need nothing but the library: no build and no engine.
export default defineConfig({
  test: {
    name: 'library',
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
