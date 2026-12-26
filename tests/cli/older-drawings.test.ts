/** A sheet keeps the drawings it was made with, also on a computer whose library has newer ones. */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { contentHash, serializePose, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { asanakit } from './command-line.js';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cli-older-'));
});

afterEach(() => rm(folder, { recursive: true }));

const boat = bundledLibrary().poses.get('navasana') as PoseSpec;
const boatHash = await contentHash(boat);
const redrawn: PoseSpec = { ...boat, counterposes: [], figure: { ...boat.figure, joints: { ...boat.figure.joints, neck: 25 } } };

const inFolder = (name: string): string => join(folder, name);

const writeSheet = async (hash: string): Promise<string> => {
  const file = inFolder('week.sheet.yaml');
  await writeFile(file, [
    'asanakit: 3', 'kind: sheet', 'id: week', 'name: Week', 'sections:', '  - name: All', '    steps:',
    '      - { pose: navasana }', '      - { pose: low-boat }', 'poses:', `  - { id: navasana, hash: "${hash}" }`,
    `  - { id: low-boat, name: Low boat, extends: { id: navasana, hash: "${hash}" }, counterposes: [], breath: hold }`, '',
  ].join('\n'));
  return file;
};

/** A library in which the boat was redrawn. */
const writeLibrary = async (): Promise<string> => {
  await mkdir(inFolder('lib'));
  await writeFile(inFolder('lib/navasana.pose.yaml'), serializePose(redrawn));
  return inFolder('lib');
};

test('a sheet is drawn as it was made, and the person is told what is newer', async () => {
  const [sheet, lib] = [await writeSheet(boatHash), await writeLibrary()];
  expect(asanakit('sheet', '--spec', sheet, '-o', inFolder('then.svg'))).toMatchObject({ status: 0, stderr: '' });
  const now = await contentHash(redrawn);
  expect(asanakit('sheet', '--spec', sheet, '--lib', lib, '-o', inFolder('now.svg'))).toMatchObject({
    status: 0,
    stderr: [
      `asanakit: ${sheet}: 2 asanas have a newer drawing. The sheet is drawn as it was made; to take a new one, write its hash:`,
      `  navasana: ${now}`,
      `  low-boat, made from navasana: ${now}`,
      '',
    ].join('\n'),
  });
  expect(await readFile(inFolder('now.svg'), 'utf8')).toBe(await readFile(inFolder('then.svg'), 'utf8'));
});

test('a version nobody has is an error that names the asana, and nothing is drawn in its place', async () => {
  const sheet = await writeSheet(`sha256:${'0'.repeat(64)}`);
  const { status, stderr } = asanakit('sheet', '--spec', sheet, '-o', inFolder('week.svg'));
  expect(status).toBe(1);
  expect(stderr).toContain('the pose "navasana" has changed since this sheet was made');
  expect(stderr).toContain('line 11');
  await expect(readFile(inFolder('week.svg'))).rejects.toThrow('ENOENT');
});
