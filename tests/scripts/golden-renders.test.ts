import { describe, expect, test } from 'vitest';
import {
  changesBetween,
  describeRenderChanges,
  formatManifest,
  manifestOf,
  type GoldenRender,
  type Manifest,
} from '../../scripts/golden-renders.js';
import { sceneText } from '../../scripts/golden-scene.js';
import { DEFAULT_STYLE_ID, parsePose, type Skeleton, solvePose, STYLES } from '@franzenzenhofer/asanakit-engine';
import { exportGlb } from '@franzenzenhofer/asanakit-three/node';

const svg = (key: string, content = '<svg/>'): GoldenRender => ({ key, extension: 'svg', content });

const STORED = manifestOf([svg('bakasana/front/stick'), svg('bakasana/own/ink'), svg('tadasana/own/ink')]);

describe('golden renders', () => {
  test('the manifest says sha256 and length in bytes, one line per key, keys sorted', () => {
    expect(formatManifest(manifestOf([svg('b/own/ink', 'é'), svg('a/own/ink', '')]))).toBe(
      '{\n' +
        ' "a/own/ink": {"sha256":"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855","bytes":0},\n' +
        ' "b/own/ink": {"sha256":"4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c","bytes":2}\n' +
        '}\n',
    );
  });

  test('the stored manifest reads back without a change', () => {
    expect(changesBetween(JSON.parse(formatManifest(STORED)) as Manifest, STORED)).toEqual([]);
  });

  test('two renders under one key stop at once', () => {
    expect(() => manifestOf([svg('a/own/ink'), svg('a/own/ink')])).toThrow('Two golden renders share the key a/own/ink');
  });

  test('changed, new and gone keys are all found', () => {
    const actual = manifestOf([svg('bakasana/front/stick', '<svg></svg>'), svg('tadasana/own/ink'), svg('x/own/ink')]);
    expect(changesBetween(STORED, actual)).toEqual([
      { key: 'bakasana/front/stick', kind: 'changed' },
      { key: 'bakasana/own/ink', kind: 'gone' },
      { key: 'x/own/ink', kind: 'new' },
    ]);
  });

  test('the message groups the keys by pose', () => {
    const message = describeRenderChanges([
      { key: 'bakasana/front/stick', kind: 'changed' },
      { key: 'bakasana/own/ink', kind: 'gone' },
      { key: 'tadasana/scene', kind: 'new' },
    ]);
    expect(message.split('\n')).toEqual([
      '3 golden renders changed in 2 poses or sheets',
      '  bakasana: front/stick, own/ink (gone)',
      '  tadasana: scene (new)',
    ]);
  });
});

describe('the text of a 3D scene', () => {
  const pose = parsePose('asanakit: 3\nkind: pose\nid: t\nname: T\n', 't.pose.yaml');
  const skeleton = solvePose(pose);

  /** The same body with every joint ball moved by `distance`. */
  const shifted = (distance: number): Skeleton => ({
    ...skeleton,
    landmarks: Object.fromEntries(
      Object.entries(skeleton.landmarks).map(([id, [x, y, z]]) => [id, [x + distance, y - distance, z + distance]]),
    ) as unknown as Skeleton['landmarks'],
  });

  test('is blind to the last bit that differs between machines, though the GLB bytes are not', async () => {
    const here = await exportGlb(skeleton);
    const there = await exportGlb(shifted(1e-17));
    expect(Buffer.from(there).equals(Buffer.from(here))).toBe(false);
    expect(sceneText(there)).toBe(sceneText(here));
  });

  test('sees a joint that really moved', async () => {
    expect(sceneText(await exportGlb(shifted(1e-4)))).not.toBe(sceneText(await exportGlb(skeleton)));
  });

  test('sees a thicker mesh and another colour', async () => {
    const here = sceneText(await exportGlb(skeleton));
    const style = STYLES[DEFAULT_STYLE_ID];
    const redder = { ...style, figure: { ...style.figure, stroke: '#121111' } };
    expect(sceneText(await exportGlb({ ...skeleton, scale: 1.01 }))).not.toBe(here);
    expect(sceneText(await exportGlb(skeleton, { style: redder }))).not.toBe(here);
  });
});
