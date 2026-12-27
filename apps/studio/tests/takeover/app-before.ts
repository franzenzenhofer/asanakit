import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../../', import.meta.url));

/** What Cloudflare Pages had live before this Studio. A build of it gives the same `sw.js`, byte for byte, as visitors have it. */
const COMMIT = '1a955da';

const unpack = (folder: string): void => {
  const archive = spawnSync('git', ['archive', '--format=tar', COMMIT, 'package.json', 'package-lock.json', 'tsconfig.json', 'src', 'editor', 'poses'], {
    cwd: REPO, maxBuffer: 1e9,
  });
  if (archive.status !== 0) {
    throw new Error(`git has no commit ${COMMIT}, from which this test builds the app of before. A shallow clone gets it with: git fetch --unshallow`);
  }
  execFileSync('tar', ['-x', '-C', folder], { input: archive.stdout });
};

/**
 * Builds the site that visitors had before this Studio, from the history of the repository and with the packages of that time:
 * nothing of that app is kept among the files. `folder` is empty and gets everything.
 */
export const buildAppBefore = (folder: string): string => {
  unpack(folder);
  const run = (command: string, args: readonly string[]): unknown =>
    execFileSync(command, args, { cwd: folder, stdio: 'pipe', env: { ...process.env, NODE_ENV: 'production' } });
  run('npm', ['ci', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund']);
  run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--config', 'editor/vite.config.ts']);
  return join(folder, 'dist/editor');
};
