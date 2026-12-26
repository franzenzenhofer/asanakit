import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, readdir, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../../', import.meta.url));

/** The last commit on main whose site was the app before this Studio. */
const COMMIT = 'ff75c435a22760a8823d2ea06bd4e4cd8dcd0a00';

const OWN_PACKAGES = '@franzenzenhofer';

const unpack = (folder: string): void => {
  const archive = spawnSync('git', ['archive', '--format=tar', COMMIT, 'apps', 'packages', 'docs/design', 'package.json', 'tsconfig.base.json'], {
    cwd: REPO, maxBuffer: 1e9,
  });
  if (archive.status !== 0) {
    throw new Error(`git has no commit ${COMMIT}, from which this test builds the app of before. A shallow clone gets it with: git fetch --unshallow`);
  }
  execFileSync('tar', ['-x', '-C', folder], { input: archive.stdout });
};

/** What is installed here, but the packages of asanakit are those of that commit. */
const linkPackages = async (folder: string): Promise<void> => {
  const [installed, linked] = [join(REPO, 'node_modules'), join(folder, 'node_modules')];
  await mkdir(join(linked, OWN_PACKAGES), { recursive: true });
  const others = (await readdir(installed)).filter((name) => name !== OWN_PACKAGES && !name.startsWith('.'));
  await Promise.all(others.map((name) => symlink(join(installed, name), join(linked, name))));
  const packages = await readdir(join(folder, 'packages'));
  await Promise.all(packages.filter((name) => name !== 'cli').map((name) =>
    symlink(join(folder, 'packages', name), join(linked, OWN_PACKAGES, `asanakit-${name}`))));
};

/**
 * Builds the site that visitors had before this Studio, from the history of the repository: nothing of that app is kept among
 * the files, and the worker in the browsers of its visitors is the one that this build has. `folder` is empty and gets everything.
 */
export const buildAppBefore = async (folder: string): Promise<string> => {
  unpack(folder);
  await linkPackages(folder);
  const out = join(folder, 'out');
  execFileSync(process.execPath, [join(REPO, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out], {
    cwd: join(folder, 'apps/studio'), stdio: 'pipe', env: { ...process.env, NODE_ENV: 'production' },
  });
  return out;
};
