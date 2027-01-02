/** Builds the script that a page with the 3D viewer carries, before any worker starts: so no two of them write the same file at once. */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const setup = (): void => {
  const cwd = fileURLToPath(new URL('..', import.meta.url));
  execFileSync('npm', ['run', '-s', 'bundle', '-w', 'packages/three'], { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
};
