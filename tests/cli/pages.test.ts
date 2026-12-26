/** `view` and `html` as somebody starts them. Their pages carry the built script of the viewer, so they need a build. */
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { asanakit, asanakitIn } from './command-line.js';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cli-pages-'));
});

afterEach(() => rm(folder, { recursive: true }));

const at = (name: string): string => join(folder, name);

/** The ids of the buttons that choose a pose, in their order. */
const chooserOf = (html: string): string[] => [...html.matchAll(/<button data-asanakit-pose="([^"]*)"/g)].map(([, id = '']) => id);

test('view writes one pose, seen from where --camera says', async () => {
  expect(asanakit('view', 'navasana', '-o', at('boat.html'), '--camera', 'back')).toMatchObject({ status: 0, stdout: `${at('boat.html')}\n` });
  const html = await readFile(at('boat.html'), 'utf8');
  expect(html).toContain('<strong>Boat Pose</strong>');
  expect(html).toContain('"camera":{"azimuth":180,"elevation":0,"roll":0}');
});

test('view without -o names the page after the pose', async () => {
  expect(asanakitIn({ cwd: folder }, 'view', 'navasana')).toMatchObject({ status: 0, stdout: 'navasana.viewer.html\n' });
  expect(await readFile(at('navasana.viewer.html'), 'utf8')).toContain('<strong>Boat Pose</strong>');
});

test('html of a sheet has each side of a pose once', async () => {
  await writeFile(at('lunge.pose.yaml'), 'asanakit: 3\nkind: pose\nid: lunge\nname: Lunge\nshows: left\nfigure: { joints: { thighL: 90 } }\n');
  await writeFile(
    at('flow.sheet.yaml'),
    'asanakit: 3\nkind: sheet\nid: flow\nname: Flow\nsections: [{ name: A, steps: [{ pose: lunge, side: both }, { pose: lunge }] }]\nposes: [{ id: lunge }]\n',
  );
  expect(asanakit('html', '--sheet', 'flow', '--lib', folder, '--title', 'My flow', '-o', at('flow.html')).status).toBe(0);
  const html = await readFile(at('flow.html'), 'utf8');
  expect(html).toContain('<h1>My flow</h1>');
  expect(chooserOf(html)).toEqual(['lunge-right', 'lunge-left']);
});

test('html of named poses keeps their order', async () => {
  expect(asanakit('html', 'navasana', 'balasana', '-o', at('two.html')).status).toBe(0);
  expect(chooserOf(await readFile(at('two.html'), 'utf8'))).toEqual(['navasana', 'balasana']);
});

test('--open on a machine without a program for it says so, and the page is there', () => {
  const { status, stdout, stderr } = asanakitIn({ env: { PATH: folder } }, 'view', 'navasana', '--open', '-o', at('boat.html'));
  expect({ status, stdout }).toEqual({ status: 1, stdout: `${at('boat.html')}\n` });
  expect(stderr).toMatch(/^asanakit: --open: cannot start "(open|xdg-open)" to show .*boat\.html\n$/);
});

test.each(['view', 'html', 'render'])('%s does not write its page over the pose it reads', async (command) => {
  const pose = 'asanakit: 3\nkind: pose\nid: still\nname: Still\n';
  await writeFile(at('still.pose.yaml'), pose);
  await symlink(at('still.pose.yaml'), at('a.html'));
  const { status, stdout, stderr } = asanakit(command, at('still.pose.yaml'), '-o', at('a.html'));
  expect({ status, stdout }).toEqual({ status: 1, stdout: '' });
  expect(stderr).toContain('which this command reads');
  expect(await readFile(at('still.pose.yaml'), 'utf8')).toBe(pose);
});
