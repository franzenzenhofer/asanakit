/** The commands whose result is what they print, so they are tested as somebody starts them. */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { bundledLibrary } from '../src/load.js';
import * as engine from '@franzenzenhofer/asanakit-engine';
import { asanakit } from './in-process.js';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cli-info-'));
});

afterEach(() => rm(folder, { recursive: true }));

const put = async (name: string, text: string): Promise<string> => {
  const path = join(folder, name);
  await writeFile(path, text);
  return path;
};

const poseText = (id: string, rest = ''): string => `asanakit: 4\nkind: pose\nid: ${id}\nname: Name of ${id}\n${rest}`;

/** A figure on one leg that falls over when it is settled. */
const ON_ONE_LEG = 'figure: { joints: { thighL: { flex: 60 } } }\n';

/** What a command printed as JSON. */
const jsonOf = async (...args: string[]): Promise<unknown> => {
  const { status, stdout, stderr } = await asanakit(...args);
  expect(status, stderr).toBe(0);
  return JSON.parse(stdout);
};

describe('list', () => {
  test('--json gives every name of a pose', async () => {
    const { poses } = await jsonOf('list', '--json') as engine.LibraryListing;
    expect(poses.find(({ id }) => id === 'utkatasana')).toMatchObject({
      name: 'Chair Pose', sanskrit: 'Utkaṭāsana', translation: 'Powerful, fierce', aliases: ['Awkward Pose', 'Powerful Pose'],
    });
    expect(poses.find(({ id }) => id === 'hanumanasana')).toMatchObject({ name: 'Monkey Pose', aliases: ['Splits', 'Front Splits'] });
  });

  test('has a line for each pose and each sheet of a folder', async () => {
    await put('tree.pose.yaml', poseText('tree', 'sanskrit: Vṛkṣāsana\n'));
    await put('flow.sheet.yaml', 'asanakit: 4\nkind: sheet\nid: flow\nname: Flow\nsections: [{ name: A, steps: [{ pose: tree }] }]\nposes: [{ id: tree }]\n');
    expect(await asanakit('list', '--lib', folder)).toMatchObject({
      status: 0, stdout: `${'tree'.padEnd(30)} Name of tree  Vṛkṣāsana\n\nsheet: flow - Flow (1 steps)\n`,
    });
  });
});

test('validate tells every problem of every file, whatever its kind, and fails', async () => {
  const good = await put('good.pose.yaml', poseText('good'));
  const bad = await put('bad.pose.yaml', 'asanakit: 4\nkind: pose\nid: bad\nbreath: exhail\n');
  const sheet = await put('week.sheet.yaml', 'asanakit: 4\nkind: sheet\nid: week\nname: Week\nsections: [{ name: A, steps: [{ pose: good }] }]\nposes: [{ id: good, name: Good }]\n');
  const { status, stdout } = await asanakit('validate', bad, good, sheet);
  expect(status).toBe(1);
  expect(stdout).toContain(`FAIL  ${bad}: 2 problem(s)\n`);
  expect(stdout).toContain('did you mean "exhale"');
  expect(stdout).toContain(`ok    ${good}  (pose good)\nok    ${sheet}  (sheet week)\n`);
});

describe('lint', () => {
  test('fails on a body that cannot exist, and goes on to the next pose', async () => {
    const broken = await put('broken.pose.yaml', poseText('broken', 'figure: { joints: { shinL: -60 } }\n'));
    const { status, stdout } = await asanakit('lint', broken, 'tadasana');
    expect(status).toBe(1);
    expect(stdout).toMatch(/^FAIL {2}broken: .*\n(.*\n)*ok {4}tadasana\n\n1\/2 poses sound\n$/);
  });

  test('of a folder checks all its poses', async () => {
    await put('good.pose.yaml', poseText('good'));
    expect(await asanakit('lint', '--lib', folder)).toMatchObject({ status: 0, stdout: 'ok    good\n\n1/1 poses sound\n' });
  });

  test('fails on a figure that breaks a claim of its own, with the claim and the measured value', async () => {
    const kneeling = await put('kneeling.pose.yaml', poseText('kneeling', 'expect: [{ onFloor: kneeL }]\n'));
    const { status, stdout } = await asanakit('lint', kneeling);
    expect(status).toBe(1);
    expect(stdout).toMatch(/^FAIL {2}kneeling: "expect\.0" is false, onFloor: kneeL\. .+\n\n0\/1 poses sound\n$/);
  });

  test('looks up the counterposes of a file in the library in use', async () => {
    const mine = await put('mine.pose.yaml', poseText('mine', 'counterposes: [tadasana]\n'));
    expect(await asanakit('lint', mine)).toMatchObject({ status: 0, stdout: 'ok    mine\n\n1/1 poses sound\n' });

    const other = join(folder, 'other');
    await mkdir(other);
    await put('other/tree.pose.yaml', poseText('tree'));
    expect(await asanakit('lint', mine, '--lib', other)).toMatchObject({
      status: 1, stdout: 'FAIL  mine: counterposes.0: no pose of the library in use has the id "tadasana"\n\n0/1 poses sound\n',
    });
  });

  test('of a folder with a counterpose nobody has names the file and the line', async () => {
    await put('bridge.pose.yaml', poseText('bridge', 'counterposes: [gone]\n'));
    const { status, stderr } = await asanakit('lint', '--lib', folder);
    expect(status).toBe(1);
    expect(stderr).toContain('bridge.pose.yaml: counterposes.0 (line 5): no pose of the library in use has the id "gone"');
  });
});

describe('a pose file that extends a pose of the library', () => {
  const BASE = bundledLibrary().poses.get('adho-mukha-svanasana') as engine.PoseSpec;
  const variation = (base: string): string =>
    poseText('dog-knees', `extends: ${base}\nfigure: { joints: { shinL: 30, shinR: 30 } }\n`);

  /** The same content, written out in full. */
  const writtenOut = (): string => {
    const aim = Object.fromEntries(Object.entries(BASE.figure.aim).filter(([bone]) => !bone.startsWith('shin')));
    const joints = { ...BASE.figure.joints, shinL: 30, shinR: 30 };
    return engine.serializePose({ ...BASE, id: 'dog-knees', name: 'Name of dog-knees', figure: { ...BASE.figure, joints, aim } });
  };

  test('works in every command like the same pose written out', async () => {
    const short = await put('short.pose.yaml', variation(`{ id: ${BASE.id}, hash: ${await engine.contentHash(BASE)} }`));
    const long = await put('long.pose.yaml', writtenOut());
    for (const command of [['landmarks', '--json'], ['landmarks'], ['keypoints'], ['lint']]) {
      const { status, stdout } = await asanakit(...command, long);
      expect(await asanakit(...command, short), command.join(' ')).toMatchObject({ status, stdout, stderr: '' });
    }
    for (const file of [short, long]) expect(await asanakit('render', file, '-o', `${file}.svg`)).toMatchObject({ status: 0, stderr: '' });
    const pictures = await Promise.all([short, long].map((file) => readFile(`${file}.svg`, 'utf8')));
    expect(pictures[0]).toBe(pictures[1]);
    expect(await asanakit('validate', short)).toMatchObject({ status: 0, stdout: `ok    ${short}  (pose dog-knees)\n` });
  });

  test('takes its base from --lib, where it must exist', async () => {
    const other = join(folder, 'other');
    await mkdir(other);
    await put('other/tree.pose.yaml', poseText('tree'));
    const hash = await engine.contentHash(engine.parsePose(poseText('tree')));
    const mine = await put('mine.pose.yaml', variation(`{ id: tree, hash: ${hash} }`));
    expect(await jsonOf('landmarks', '--json', mine, '--lib', other)).toMatchObject({ pose: 'dog-knees' });
    expect(await asanakit('landmarks', mine)).toMatchObject({
      status: 1, stdout: '',
      stderr: 'mine.pose.yaml: 1 problem(s)\n  - extends.id (line 5): there is no pose with the id "tree", so this variation has no base\n',
    });
  });

  test('without a hash is told the hash, and with one that nobody has is an error, never another figure', async () => {
    const hash = await engine.contentHash(BASE);
    const bare = await asanakit('landmarks', await put('bare.pose.yaml', variation(`{ id: ${BASE.id} }`)));
    expect(bare).toMatchObject({ status: 1, stdout: '' });
    expect(bare.stderr).toContain(`add hash: ${hash}\n`);

    const old = await asanakit('landmarks', '--json', await put('old.pose.yaml', variation(`{ id: ${BASE.id}, hash: sha256:${'0'.repeat(64)} }`)));
    expect(old).toMatchObject({ status: 1, stdout: '' });
    expect(old.stderr).toMatch(/^old\.pose\.yaml: 1 problem\(s\)\n {2}- extends\.hash \(line 5\): the base "adho-mukha-svanasana" has changed .+\n$/);
  });
});

test('vocab prints lists of the engine and nothing else', async () => {
  expect(await jsonOf('vocab')).toEqual({
    joints: engine.BONE_IDS,
    jointAxes: engine.JOINT_AXES,
    landmarks: engine.LANDMARK_IDS,
    muscles: engine.MUSCLE_ENTRIES.map((id) => ({ id, label: engine.muscleName(id), region: engine.MUSCLES[engine.muscleAndSide(id).muscle].region })),
    styles: engine.STYLE_IDS.map((id) => ({ id, label: engine.STYLE_NAMES[id] })),
    cameras: engine.CAMERA_PRESET_IDS,
    breaths: engine.BREATHS,
    sides: engine.STEP_SIDES,
    drishtis: Object.entries(engine.DRISHTIS).map(([id, label]) => ({ id, label })),
    recommendedFamilies: engine.RECOMMENDED_FAMILIES,
    papers: Object.values(engine.PAPERS),
    orientations: engine.ORIENTATIONS,
  });
});

test('vocab has the sides of a muscle with a readable name', async () => {
  const { muscles } = await jsonOf('vocab') as { muscles: readonly { id: string }[] };
  expect(muscles.filter(({ id }) => id.startsWith('quadriceps'))).toEqual([
    { id: 'quadriceps', label: 'Quadriceps', region: 'lower' }, { id: 'quadricepsL', label: 'Quadriceps, left', region: 'lower' },
    { id: 'quadricepsR', label: 'Quadriceps, right', region: 'lower' },
  ]);
});

test('schema prints the one that was asked for, a pose by default', async () => {
  expect(await jsonOf('schema')).toEqual(engine.jsonSchema('pose'));
  for (const kind of ['sheet', 'collection', 'backup'] as const) expect(await jsonOf('schema', kind)).toEqual(engine.jsonSchema(kind));
});

describe('a figure as numbers', () => {
  test('keypoints: --format and --normalize have their effect', async () => {
    expect(await jsonOf('keypoints', 'navasana')).toMatchObject({
      pose: 'navasana', name: 'Boat Pose', format: 'mediapipe33', space: 'stature', keypoints: { length: 33 },
    });
    expect(await jsonOf('keypoints', 'navasana', '--format', 'coco17', '--normalize')).toMatchObject({
      format: 'coco17', space: 'normalized', keypoints: { length: 17 },
    });
  });

  test.each([['keypoints'], ['landmarks', '--json']])('%s: a figure is settled when --settle says so', async (...command) => {
    const authored = await put('authored.pose.yaml', poseText('one-leg', ON_ONE_LEG));
    expect(await jsonOf(...command, authored, '--settle')).not.toEqual(await jsonOf(...command, authored));
  });

  test('landmarks: a table to read, and everything about the bones as JSON', async () => {
    const { status, stdout } = await asanakit('landmarks', 'navasana');
    expect(status).toBe(0);
    expect(stdout).toMatch(/^landmark +left +up +forward\nhipCenter( +-?\d\.\d{3}){3}\n/);
    expect(Object.keys(await jsonOf('landmarks', 'navasana', '--json') as object)).toEqual(['pose', 'height', 'bounds', 'landmarks', 'bones']);
  });

  test('--lib has its effect, and with a pose file, which needs no library, it is an error', async () => {
    const file = await put('mine.pose.yaml', poseText('mine'));
    expect(await jsonOf('landmarks', '--json', 'mine', '--lib', folder)).toMatchObject({ pose: 'mine' });
    expect(await asanakit('landmarks', file, '--lib', folder)).toMatchObject({
      status: 1, stdout: '', stderr: `asanakit: --lib: no effect on ${file}, because a pose file is read as it is\n`,
    });
  });
});
