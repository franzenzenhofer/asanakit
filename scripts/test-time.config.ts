import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

/** The tests of the repository without the other projects: only then does Vitest hand `--execArgv`, and so the profiler, to a worker. */
export default defineConfig({
  ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', pool: 'forks', maxWorkers: 1, testTimeout: 3_600_000, globalSetup: ['tests/global-setup.ts'], setupFiles: ['tests/pause.ts'] },
});
