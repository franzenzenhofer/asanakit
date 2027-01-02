import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

const resolve = { conditions: ['asanakit-source', ...defaultServerConditions] };

// The browser takes its time zone from here, so a day begins at the same moment on every machine.
process.env['TZ'] = 'Europe/Vienna';

const shares = Number(process.env['PICTURE_SHARES'] ?? 1);

/**
 * Takes the pictures that `npm run compare` compares. It is no test and belongs to no gate. The states are dealt out to
 * several workers, each with a browser of its own.
 */
export default defineConfig({
  test: {
    globalSetup: ['tests/browser/setup.ts'],
    maxWorkers: shares,
    // When a few pictures are taken again there is not one for every worker.
    passWithNoTests: true,
    projects: Array.from({ length: shares }, (_, share) => ({
      ssr: { resolve },
      test: {
        name: `share ${share + 1}`,
        include: ['tests/browser/pictures/take.pictures.ts'],
        environment: 'node' as const,
        testTimeout: 60_000,
        hookTimeout: 60_000,
        provide: { share, shares },
      },
    })),
  },
  ssr: { resolve },
  environments: { __vitest__: { resolve } },
});
