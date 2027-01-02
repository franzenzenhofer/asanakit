/** Pages with the 3D viewer, written in this process. `tests/cli/pages.test.ts` starts the CLI itself. */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Command } from 'commander';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { registerRenderCommands } from './commands/render.js';
import { registerViewCommands } from './commands/view.js';
import { viewerPath } from './pages.js';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'viewer-pages-'));
});

afterEach(() => rm(folder, { recursive: true }));

const at = (name: string): string => join(folder, name);

/** The page that a command writes. */
const pageOf = async (...args: string[]): Promise<string> => {
  const program = new Command();
  registerViewCommands(program);
  registerRenderCommands(program);
  await program.parseAsync([...args, '-o', at('a.html')], { from: 'user' });
  return readFile(at('a.html'), 'utf8');
};

const BACK = '"camera":{"azimuth":180,"elevation":0,"roll":0}';

test.each(['view', 'render'])('%s shows the pose from its own side, or from where --camera says', async (command) => {
  const own = await pageOf(command, 'navasana');
  expect(own).toContain('Boat Pose');
  expect(own).not.toContain(BACK);
  expect(await pageOf(command, 'navasana', '--camera', 'back')).toContain(BACK);
});

test('a page of view is named after its pose when nobody says a name', () => {
  expect([viewerPath(undefined, { id: 'navasana' }), viewerPath('a.html', { id: 'navasana' })]).toEqual(['navasana.viewer.html', 'a.html']);
});

/** The ids of the buttons that choose a pose, in their order. */
const chooserOf = (html: string): string[] => [...html.matchAll(/<button data-asanakit-pose="([^"]*)"/g)].map(([, id = '']) => id);

test('html has the poses in the order they were named, or each side of a pose of a sheet once', async () => {
  expect(chooserOf(await pageOf('html', 'navasana', 'balasana'))).toEqual(['navasana', 'balasana']);
  await writeFile(at('lunge.pose.yaml'), 'asanakit: 4\nkind: pose\nid: lunge\nname: Lunge\nshows: left\nfigure: { joints: { thighL: 90 } }\n');
  await writeFile(
    at('flow.sheet.yaml'),
    'asanakit: 4\nkind: sheet\nid: flow\nname: Flow\nsections: [{ name: A, steps: [{ pose: lunge, side: both }, { pose: lunge }] }]\nposes: [{ id: lunge }]\n',
  );
  const html = await pageOf('html', '--sheet', 'flow', '--lib', folder, '--title', 'My flow');
  expect(html).toContain('<h1>My flow</h1>');
  expect(chooserOf(html)).toEqual(['lunge-right', 'lunge-left']);
});

test('--open on a machine without a program for it says so, and the page is there', async () => {
  vi.stubEnv('PATH', folder);
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
  await expect(pageOf('view', 'navasana', '--open')).rejects.toThrow(/^--open: cannot start "(open|xdg-open)" to show .*a\.html$/);
  expect(await readFile(at('a.html'), 'utf8')).toContain('Boat Pose');
});
