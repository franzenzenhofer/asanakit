/** Builds the script that a page with the 3D viewer carries, before any worker starts: so no two of them write the same file at once. */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** Two projects of the suite need the script. The first one builds it for both, also because the second has a temp folder that must stay empty. */
const BUILT = 'ASANAKIT_VIEWER_IS_BUILT';

export const setup = (): void => {
  if (process.env[BUILT] !== undefined) return;
  const cwd = fileURLToPath(new URL('..', import.meta.url));
  execFileSync('npm', ['run', '-s', 'bundle', '-w', 'packages/three'], { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
  process.env[BUILT] = 'yes';
};
