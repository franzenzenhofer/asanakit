/**
 * Does what docs/AUTHORING.md tells its reader to do: writes the files, runs the commands, and compares what comes out with what the
 * guide prints. Its pictures are written by `npm run gallery`, its tables are compared in tests/docs.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseDocument, parsePose, serializePose, validatePose } from '@franzenzenhofer/asanakit-engine';
import { renderPng } from '@franzenzenhofer/asanakit';
import { GUIDE_FOLDER } from '../scripts/gallery.js';
import { MISTAKES } from '../scripts/guide-mistakes.js';
import { guidePictures } from '../scripts/guide-pictures.js';
import { type Files, guide, partsOf, type Place, placesOf, poseInWork } from '../scripts/guide.js';
import { AUTHORING } from '../scripts/write-docs.js';
import { COMMAND, ENVIRONMENT } from './cli/command-line.js';

const document = guide();
const places = placesOf(document);
const yaml = partsOf(document).filter(({ kind }) => kind === 'yaml').map(({ text }) => text);
const inOrder = (kind: string): Place[] => places.filter(({ part }) => part.kind === kind);

const FIGURE_KEY = /^(aim|joints|root):/;

/** A block that shows one part of a file, put where it belongs in one. */
const inAFile = (text: string): string => {
  if (text.includes('asanakit: 4')) return text;
  const head = (kind: string): string => `asanakit: 4\nkind: ${kind}\nid: part\nname: Part\n`;
  if (text.startsWith('print:')) return head('sheet') + text;
  return head('pose') + (FIGURE_KEY.test(text) ? `figure:\n${text.replace(/^/gm, '  ')}` : text);
};

describe('the YAML of the guide', () => {
  it('is there', () => expect(yaml.length).toBeGreaterThan(8));

  it.each(yaml.map((text) => [text.split('\n', 1)[0], text] as const))('follows the format: %s', (_, text) => {
    expect(() => parseDocument(inAFile(text), 'block')).not.toThrow();
  });

  it('shows no angle that a body cannot do, wherever a part is shown alone', () => {
    const parts = yaml.filter((text) => FIGURE_KEY.test(text));
    expect(parts.length).toBeGreaterThan(1);
    // Whether such a part stands on the floor or has a side is not what it shows.
    const found = parts.flatMap((text) => validatePose(parsePose(inAFile(text))).filter((issue) => 'bone' in issue));
    expect(found).toEqual([]);
  });

  it('prints as the finished file what the steps before it have made', () => {
    const [name] = places.flatMap(({ files }) => [...files.keys()]);
    const finished = places.findLastIndex(({ part }) => part.kind === 'yaml' && part.text.startsWith(`# ${name}\n`));
    const before = poseInWork(places[finished - 1]?.files ?? new Map());
    const after = poseInWork(places[finished]?.files ?? new Map());
    expect(after.figure).toEqual(before.figure);
    expect(after.expect).toEqual(before.expect);
    expect(after.contact).toEqual(before.contact);
    expect(validatePose(after)).toEqual([]);
    expect(before.review, 'the steps come first').toBeUndefined();
    expect(after.review?.status).toBe('reviewed');
  });
});

describe('the commands of the guide', () => {
  let folder: string;
  let shell: NodeJS.ProcessEnv;

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'guide-'));
    const bin = join(folder, 'bin');
    await mkdir(bin);
    // The reader has installed the command; here a file of that name starts the source.
    const program = join(bin, 'asanakit');
    await writeFile(program, `#!/bin/sh\nexec ${COMMAND.map((word) => `'${word}'`).join(' ')} "$@"\n`);
    await chmod(program, 0o755);
    shell = { ...ENVIRONMENT, PATH: `${bin}${delimiter}${dirname(process.execPath)}${delimiter}${process.env['PATH']}` };
  });

  afterAll(() => rm(folder, { recursive: true }));

  const run = async (files: Files, command: string): Promise<{ readonly status: number | null; readonly output: string }> => {
    const work = await mkdtemp(join(folder, 'work-'));
    for (const [name, pose] of files) await writeFile(join(work, name), serializePose(pose));
    const { status, stdout, stderr } = spawnSync('/bin/sh', ['-c', command], { cwd: work, encoding: 'utf8', env: shell });
    return { status, output: stdout + stderr };
  };

  /** `$ command`, then what it says up to the next one. */
  const calls = inOrder('console').flatMap(({ part, files }) =>
    part.text.split(/^\$ /m).slice(1).map((call) => {
      const [command = '', ...lines] = call.split('\n');
      return { command, files, printed: lines.join('\n') };
    }));

  it.each(calls)('prints what $command says, call $#', async ({ command, files, printed }) => {
    expect((await run(files, command)).output.trim()).toBe(printed.trim());
  });

  it('says false claims and impossible joints as failures and a sound pose as none', () => {
    expect(calls.filter(({ printed }) => printed.includes('FAIL')).length).toBeGreaterThan(2);
    expect(calls.at(-1)?.printed).not.toContain('FAIL');
  });

  // The calls of the loop stand before the example, so they get its finished file.
  const finished = inOrder('console').at(-1)?.files ?? new Map();

  it.each(inOrder('bash').map(({ part }) => part.text))('runs %s', async (command) => {
    const { status, output } = await run(finished, command);
    expect(status, output).toBe(0);
    expect(output).not.toBe('');
  });

  it('names only commands and options that exist', () => {
    const [program, ...own] = COMMAND;
    const help = (...command: string[]): string => spawnSync(program, [...own, ...command, '--help'], { encoding: 'utf8', env: ENVIRONMENT }).stdout;
    const inline = [...document.matchAll(/`(asanakit [^`]+)`/g)].map(([, code = '']) => code);
    const code = [...inline, ...partsOf(document).filter(({ kind }) => kind === 'bash').map(({ text }) => text)].join('\n');
    const named = [...code.matchAll(/asanakit ([a-z]+)(.*)/g)].map(([, command = '', rest = '']) => ({ command, options: rest.match(/--[a-z-]+/g) ?? [] }));
    const known = [...help().matchAll(/^ {2}([a-z]+) /gm)].map(([, name]) => name);
    expect(named.filter(({ command }) => !known.includes(command))).toEqual([]);
    for (const { command, options } of named.filter((call) => call.options.length > 0)) {
      const offered = help(command);
      expect(options.filter((option) => !offered.includes(option)), command).toEqual([]);
    }
  });
});

/** The angles the guide gives for a body on the floor, each as a figure whose contacts lint measures. */
describe('a body that lies on the floor', () => {
  const said = document.slice(document.indexOf('For somebody lying on the back'), document.indexOf('### Turns,'));
  const back = (elevation: number): string => `{ azimuth: 180, elevation: ${elevation} }`;
  const both = (bone: string, aim: string): string => ['L', 'R'].map((side) => `    ${bone}${side}: ${aim}\n`).join('');
  const LYING = 'headCenter, shoulderL, shoulderR, handTipL, handTipR, ankleL, ankleR';

  it.each([
    ['on the back', `${LYING}, hipCenter, kneeL, kneeR`, ['`-2`', '`elevation: -7`'],
      `    pelvis: ${back(0)}\n${both('upperArm', '{ elevation: -7 }')}${both('thigh', '{ elevation: -2 }')}`],
    ['on the front', `${LYING}, hipCenter, kneeL, kneeR, toeL, toeR`, ['`-3`', '`-10`'],
      `    pelvis: { elevation: 0 }\n${both('upperArm', back(-7))}${both('thigh', back(-3))}${both('foot', back(-10))}`],
    ['with raised hips', `${LYING}, toeL, toeR`, [`\`${back(-40)}\``, `\`${back(20)}\``, '`-5`'],
      `    pelvis: ${back(-40)}\n    neck: ${back(20)}\n    head: ${back(0)}\n${both('upperArm', '{ elevation: -5 }')}${both('thigh', '{ elevation: 16 }')}${both('shin', '{ elevation: -90 }')}${both('foot', '{ elevation: -20 }')}`],
  ])('%s has every part on it with the angles of the guide', (_, contact, angles, aim) => {
    for (const angle of angles) expect(said).toContain(angle);
    expect(validatePose(parsePose(inAFile(`contact: [ ${contact} ]\nfigure:\n  aim:\n${aim}`)))).toEqual([]);
  });
});

describe('the pictures of the guide', () => {
  const pictures = guidePictures(document);

  it.each(pictures)('$name shows what the engine draws today, and is small', async ({ name, svg, pngWidth }) => {
    const stored = await readFile(join(GUIDE_FOLDER, `${name}.png`));
    if (!stored.equals(renderPng(svg, { width: pngWidth }))) expect.fail(`docs/authoring/${name}.png is out of date. Run: npm run gallery, and look at it`);
    expect(stored.byteLength).toBeLessThan(40_000);
  });

  it('are the ones it shows, each once, and no other file is in the folder', async () => {
    const drawn = pictures.map(({ name }) => `${name}.png`).sort();
    expect(inOrder('picture').map(({ part }) => part.text.replace('authoring/', '')).sort()).toEqual(drawn);
    expect((await readdir(GUIDE_FOLDER)).filter((file) => file.endsWith('.png')).sort()).toEqual(drawn);
  });

  it.each(MISTAKES)('$name: the repair is sound', ({ correct }) => {
    expect(validatePose(correct)).toEqual([]);
  });

  it('lint finds each mistake but the one of which the guide says that it does not', () => {
    expect(MISTAKES.filter(({ wrong }) => validatePose(wrong).length === 0).map(({ name }) => name)).toEqual(['mistake-knee']);
  });
});

describe('the links of the guide', () => {
  /** As GitHub makes the address of a heading. */
  const anchors = (text: string): string[] =>
    [...text.matchAll(/^#+ (.+)$/gm)].map(([, title = '']) => title.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-'));

  const links = [...document.matchAll(/\]\((?!https?:)([^)\s#]*)(?:#([^)\s]+))?\)/g)].map(([, path = '', anchor]) => ({ path, anchor }));

  it.each(links)('$path#$anchor leads somewhere', async ({ path, anchor }) => {
    const file = path === '' ? AUTHORING : join(dirname(AUTHORING), path);
    expect(existsSync(file)).toBe(true);
    if (anchor !== undefined) expect(anchors(await readFile(file, 'utf8'))).toContain(anchor);
  });
});
