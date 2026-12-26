/*
 * docs/spec/PROMISE.md, as far as no other test holds the code to it. The ticket E10-05 in docs/roadmap/E10-release-1-0.md
 * says for every sentence of the page which test that is.
 */
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonSchema, parseDocument, parsePose, serializePose } from '@franzenzenhofer/asanakit-engine';
import { brokenPromises, publishSchemas, RECORD_FILE, SCHEMA_PATH, unpublishedSchemas } from '../../scripts/published-schemas.js';
import { asanakit } from '../cli/command-line.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const readHere = (path: string): Promise<string> => readFile(join(ROOT, path), 'utf8');

const POSE = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n';
const SHEET = 'asanakit: 3\nkind: sheet\nid: monday\nname: Monday\nsections: [{ name: A, steps: [{ pose: tree }] }]\nposes: [{ id: tree, name: Tree }]\n';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promise-'));
});

afterEach(() => rm(folder, { recursive: true }));

describe('a published schema', () => {
  const put = (name: string, text: string): Promise<void> => writeFile(join(folder, SCHEMA_PATH, name), text);
  const recorded = async (): Promise<[string, string][]> =>
    Object.entries(JSON.parse(await readFile(join(folder, RECORD_FILE), 'utf8')) as Record<string, string>);

  beforeEach(async () => {
    await mkdir(join(folder, SCHEMA_PATH), { recursive: true });
    await mkdir(join(folder, 'docs/spec'), { recursive: true });
    await writeFile(join(folder, RECORD_FILE), '{}\n');
    await put('pose-v3.json', '{"title":"pose"}\n');
    await put('404.html', 'no schema');
  });

  it('of this repository is what it was when it was released', () => {
    expect(brokenPromises(ROOT)).toEqual([]);
  });

  it('may change until a release publishes it', async () => {
    await put('pose-v3.json', '{"title":"another pose"}\n');
    expect(brokenPromises(folder)).toEqual([]);
    expect(unpublishedSchemas(folder)).toEqual(['pose-v3.json']);
  });

  it('may not change afterwards, not by one character, and may not go', async () => {
    publishSchemas(folder);
    expect([brokenPromises(folder), unpublishedSchemas(folder)]).toEqual([[], []]);
    await put('pose-v3.json', '{"title":"pose"}');
    expect(brokenPromises(folder)).toEqual([expect.stringMatching(/^pose-v3\.json is published and was changed.*new version/)]);
    await rm(join(folder, SCHEMA_PATH, 'pose-v3.json'));
    expect(brokenPromises(folder)).toEqual([expect.stringMatching(/^pose-v3\.json is published and is gone.*new version/)]);
  });

  it('cannot be published a second time with another text', async () => {
    publishSchemas(folder);
    const before = await recorded();
    await put('pose-v3.json', '{"title":"another pose"}\n');
    expect(() => publishSchemas(folder)).toThrow(/pose-v3\.json is published and was changed/);
    expect(await recorded()).toEqual(before);
  });

  it('stays beside the one of a new version', async () => {
    publishSchemas(folder);
    const [first] = await recorded();
    await put('pose-v4.json', '{"title":"new pose"}\n');
    expect([brokenPromises(folder), unpublishedSchemas(folder)]).toEqual([[], ['pose-v4.json']]);
    publishSchemas(folder);
    expect(await recorded()).toEqual([first, ['pose-v4.json', expect.stringMatching(/^sha256:[0-9a-f]{64}$/)]]);
  });
});

/** A command that reads a file of somebody, and the file it writes, if it writes one. */
interface FileCommand {
  readonly name: string;
  readonly args: (pose: string, sheet: string) => readonly string[];
  readonly writes?: string;
}

const COMMANDS: readonly FileCommand[] = [
  { name: 'validate', args: (pose, sheet) => ['validate', pose, sheet] },
  { name: 'lint', args: (pose) => ['lint', pose] },
  { name: 'keypoints', args: (pose) => ['keypoints', pose] },
  { name: 'landmarks', args: (pose) => ['landmarks', pose] },
  { name: 'render', args: (pose) => ['render', pose], writes: 'tree.svg' },
  { name: 'gltf', args: (pose) => ['gltf', pose], writes: 'tree.glb' },
  { name: 'view', args: (pose) => ['view', pose], writes: 'view.html' },
  { name: 'html', args: (pose) => ['html', pose], writes: 'page.html' },
  { name: 'strip', args: (pose) => ['strip', pose, pose], writes: 'strip.svg' },
  { name: 'sheet with poses', args: (pose) => ['sheet', pose], writes: 'grid.svg' },
  { name: 'sheet with a sheet file', args: (_pose, sheet) => ['sheet', '--spec', sheet], writes: 'sheet.html' },
];

describe.each(COMMANDS)('the command $name', ({ args, writes }) => {
  const start = async (pose: string, sheet: string) => {
    const [poseFile, sheetFile] = [join(folder, 'tree.pose.yaml'), join(folder, 'monday.sheet.yaml')];
    await writeFile(poseFile, pose);
    await writeFile(sheetFile, sheet);
    const out = writes === undefined ? undefined : join(folder, writes);
    const { status, stdout, stderr } = asanakit(...args(poseFile, sheetFile), ...(out === undefined ? [] : ['-o', out]));
    expect([await readFile(poseFile, 'utf8'), await readFile(sheetFile, 'utf8')]).toEqual([pose, sheet]);
    return { status, said: stdout + stderr, hasWritten: out !== undefined && existsSync(out) };
  };

  it('refuses a file of another version, names both versions and writes nothing', async () => {
    const { status, said, hasWritten } = await start(POSE.replace('3', '2'), SHEET.replace('3', '2'));
    expect(said).toContain('asanakit (line 1): this file is format 2, this asanakit reads format 3');
    expect([status, hasWritten]).toEqual([1, false]);
  });

  it('leaves the file it reads as it is', async () => {
    const { status, said, hasWritten } = await start(`# mine\n${POSE}`, `# mine\n${SHEET}`);
    expect(status, said).toBe(0);
    expect(hasWritten).toBe(writes !== undefined);
  });
});

it('a program that writes a file again loses the comments and keeps the content', () => {
  const text = `# my first pose\n${POSE}cues:\n  - Breathe # slowly\nx-mine: 1\n`;
  expect(serializePose(parsePose(text))).toBe(`${POSE}cues: [ Breathe ]\nx-mine: 1\n`);
});

describe('docs/spec/PROMISE.md', () => {
  it('shows the message that the reader gives', async () => {
    const [, shown] = /```text\n(.*)\n```/.exec(await readHere('docs/spec/PROMISE.md')) ?? [];
    expect(() => parseDocument(POSE.replace('3', '2'), 'tree.pose.yaml')).toThrow(shown ?? 'the page shows no message');
  });

  it('is linked from the README and the spec, and every file it links to is there', async () => {
    expect(await readHere('README.md')).toContain('](docs/spec/PROMISE.md)');
    expect(await readHere('docs/spec/format-v3.md')).toContain('](PROMISE.md)');
    const files = [...(await readHere('docs/spec/PROMISE.md')).matchAll(/\]\(([^)]+)\)/g)].map(([, link = '']) => link);
    expect(files.length).toBeGreaterThan(2);
    expect(files.filter((link) => !existsSync(join(ROOT, 'docs/spec', link)))).toEqual([]);
  });

  it('sends the reader to a changelog that says with which release this version of the format began', async () => {
    const [, version] = /-v(\d+)\.json$/.exec(String(jsonSchema('pose')['$id'])) ?? [];
    expect(await readHere('CHANGELOG.md')).toContain(`**Format ${version} is the only format.**`);
  });
});
