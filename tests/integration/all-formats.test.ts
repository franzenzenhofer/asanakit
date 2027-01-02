/**
 * The whole product, end to end: every run generates the full Ashtanga Primary
 * Series, and eight very different poses in every format asanakit supports - SVG, PNG,
 * contact sheet, GLB, glTF, fullscreen viewer HTML, showcase HTML, keypoints,
 * landmarks, and a physics-settled render. The files go into a temp folder of
 * this run, which is removed afterwards: tests leave nothing behind.
 */
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { bundledLibrary, readViewerBundle, renderPng } from '@franzenzenhofer/asanakit';
import {
  expandSheet,
  layoutGrid,
  type Library,
  type PoseSpec,
  renderSheetPages,
  renderSvg,
  resolveCamera,
  type Skeleton,
  solvePose,
  toKeypoints,
} from '@franzenzenhofer/asanakit-engine';
import { buildShowcaseHtml, buildViewerHtml, type ShowcaseEntry } from '@franzenzenhofer/asanakit-three';
import { exportGlb, exportGltf } from '@franzenzenhofer/asanakit-three/node';
import { settlePose } from '@franzenzenhofer/asanakit-physics';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/** One pose per kind of posture, over five cameras; viparita-karani brings a wall besides the mat. */
const VARIED_IDS = [
  'virabhadrasana-b',
  'natarajasana',
  'ardha-matsyendrasana',
  'supta-matsyendrasana',
  'bakasana',
  'sirsasana',
  'viparita-karani',
  'savasana',
] as const;

const bundle = await readViewerBundle();

let out = '';
let lib: Library;
let primarySteps: { pose: PoseSpec; label: string }[] = [];
let varied: ShowcaseEntry[] = [];

beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), 'asanakit-integration-'));
  await mkdir(`${out}/primary`);
  await mkdir(`${out}/varied`);

  lib = bundledLibrary();
  const sheet = lib.sheets.get('ashtanga-primary');
  if (sheet === undefined) throw new Error('bundled library lost the ashtanga-primary sheet');
  primarySteps = expandSheet(sheet).map((s) => ({ pose: s.pose, label: s.label }));

  varied = VARIED_IDS.map((id) => {
    const pose = lib.poses.get(id);
    if (pose === undefined) throw new Error(`bundled library lost the pose "${id}"`);
    return { pose, skeleton: solvePose(pose) };
  });
}, 60_000);

afterAll(async () => {
  await rm(out, { recursive: true, force: true });
});

describe('the full Primary Series', () => {
  test('has the whole practice: 60 steps over 37+ distinct asanas', () => {
    expect(primarySteps.length).toBeGreaterThanOrEqual(60);
    expect(new Set(primarySteps.map((s) => s.pose.id)).size).toBeGreaterThanOrEqual(37);
  });

  test('every step renders to SVG', async () => {
    for (const [i, step] of primarySteps.entries()) {
      const svg = renderSvg(step.pose, { width: 300, height: 380 });
      expect(svg, step.label).toContain('</svg>');
      expect(svg, step.label).toContain(`data-pose="${step.pose.id}"`);
      await writeFile(`${out}/primary/${String(i + 1).padStart(2, '0')}-${step.pose.id}.svg`, svg);
    }
  }, 60_000);

  test('the whole series renders as one PNG contact sheet', async () => {
    const poses = primarySteps.map((s) => ({ ...s.pose, name: s.label }));
    const grid = layoutGrid(poses, { columns: 7, cellWidth: 250, cellHeight: 300, numbered: true });
    const png = renderPng(renderSheetPages(grid).join(''));
    expect(png.subarray(0, 4)).toEqual(PNG_MAGIC);
    expect(png.byteLength).toBeGreaterThan(50_000);
    await writeFile(`${out}/primary-series.png`, png);
  }, 60_000);

  test('the whole series becomes one self-contained showcase HTML', async () => {
    const entries: ShowcaseEntry[] = [];
    const seen = new Set<string>();
    for (const step of primarySteps) {
      if (seen.has(step.pose.id)) continue;
      seen.add(step.pose.id);
      entries.push({ pose: step.pose, skeleton: solvePose(step.pose) });
    }
    const html = buildShowcaseHtml(entries, { bundle, title: 'Ashtanga Primary Series' });
    for (const { pose } of entries) expect(html).toContain(`data-asanakit-pose="${pose.id}"`);
    expect(html).not.toMatch(/<script[^>]+src=/);
    expect(html).not.toMatch(/<link[^>]+href=/);
    await writeFile(`${out}/primary-series.html`, html);
  }, 60_000);
});

describe('eight varied poses, in every format', () => {
  test('they cover standing, twisted, balancing, inverted and lying bodies from five cameras', () => {
    expect(varied).toHaveLength(8);
    expect(new Set(varied.map(({ pose }) => pose.family))).toEqual(
      new Set(['standing', 'twist', 'arm-balance', 'inversion', 'supine']),
    );
    // ardha-matsyendrasana is folded on the floor, so it is seen from above.
    const fromAbove = { azimuth: -60, elevation: 30, roll: 0 };
    // Both that lie on the back are seen slantwise, so that they do not seem to stand.
    const lying = { azimuth: -60, elevation: 45, roll: 0 };
    expect(new Set(varied.map(({ pose }) => JSON.stringify(pose.camera)))).toEqual(
      new Set(['front', 'side', 'left', fromAbove, lying].map((camera) => JSON.stringify(camera))),
    );
  });

  test('SVG and PNG', async () => {
    for (const { pose, skeleton } of varied) {
      const svg = renderSvg(pose, { skeleton, width: 320, height: 260, title: true });
      expect(svg, pose.id).toContain(`data-pose="${pose.id}"`);
      for (const prop of pose.props) expect(svg, pose.id).toContain(`data-prop="${prop.type}"`);
      const png = renderPng(svg, {});
      expect(png.subarray(0, 4), pose.id).toEqual(PNG_MAGIC);
      await writeFile(`${out}/varied/${pose.id}.svg`, svg);
      await writeFile(`${out}/varied/${pose.id}.png`, png);
    }
  }, 60_000);

  test('GLB models any 3D viewer can open', async () => {
    for (const { skeleton, pose } of varied) {
      const glb = await exportGlb(skeleton, { engaged: pose.muscles.engaged, stretched: pose.muscles.stretched });
      expect(new TextDecoder().decode(glb.slice(0, 4)), pose.id).toBe('glTF');
      expect(new DataView(glb.buffer).getUint32(8, true), pose.id).toBe(glb.byteLength);
      await writeFile(`${out}/varied/${pose.id}.glb`, glb);
    }
  }, 60_000);

  test('glTF JSON with a node per bone', async () => {
    const { pose, skeleton } = varied[0] as ShowcaseEntry;
    const gltf = JSON.parse(await exportGltf(skeleton)) as { nodes?: { name?: string }[] };
    expect((gltf.nodes ?? []).filter((n) => n.name?.startsWith('bone:'))).toHaveLength(21);
    await writeFile(`${out}/varied/${pose.id}.gltf`, JSON.stringify(gltf));
  });

  test('fullscreen viewer HTML per pose', async () => {
    for (const { pose, skeleton } of varied) {
      const html = buildViewerHtml(skeleton, {
        bundle,
        title: pose.name,
        subtitle: pose.sanskrit,
        camera: resolveCamera(pose.camera),
      });
      expect(html, pose.id).toContain('window.ASANAKIT_VIEWER');
      expect(html, pose.id).not.toMatch(/<script[^>]+src=|<link[^>]+href=|@import|fetch\(["'`]http/);
      await writeFile(`${out}/varied/${pose.id}.viewer.html`, html);
    }
  }, 60_000);

  test('one showcase HTML with all eight poses', async () => {
    const html = buildShowcaseHtml(varied, { bundle, title: 'Varied Poses' });
    for (const { pose } of varied) expect(html).toContain(`data-asanakit-pose="${pose.id}"`);
    await writeFile(`${out}/varied-poses.html`, html);
  });

  test('keypoints in both standards, with real z', () => {
    for (const { skeleton, pose } of varied) {
      const mp = toKeypoints(skeleton, 'mediapipe33');
      const coco = toKeypoints(skeleton, 'coco17');
      expect(mp.keypoints, pose.id).toHaveLength(33);
      expect(coco.keypoints, pose.id).toHaveLength(17);
      expect(mp.keypoints.some((k) => k.z !== 0), pose.id).toBe(true);
    }
  });

  test('landmarks: the solved skeleton serialises', async () => {
    const { pose, skeleton } = varied[0] as ShowcaseEntry;
    const json = JSON.stringify({ pose: pose.id, landmarks: skeleton.landmarks, bounds: skeleton.bounds });
    expect(JSON.parse(json)).toHaveProperty('landmarks.hipCenter');
    await writeFile(`${out}/varied/${pose.id}.landmarks.json`, json);
  });
});

describe('physics-settled output', () => {
  test('a settled pose renders and is deterministic per machine', async () => {
    const pose = lib.poses.get('adho-mukha-svanasana');
    if (pose === undefined) throw new Error('bundled library lost adho-mukha-svanasana');
    const a: Skeleton = await settlePose(pose);
    const b: Skeleton = await settlePose(pose);
    expect(a.landmarks).toEqual(b.landmarks);
    const svg = renderSvg(pose, { skeleton: a });
    expect(svg).toContain('</svg>');
    await writeFile(`${out}/settled-downdog.svg`, svg);
  }, 60_000);
});

describe('the output folder', () => {
  test('contains exactly this run\'s artifacts', async () => {
    const files = await readdir(out);
    expect(files.sort()).toEqual(
      ['primary', 'primary-series.html', 'primary-series.png', 'settled-downdog.svg', 'varied', 'varied-poses.html'].sort(),
    );
    expect((await readdir(`${out}/primary`)).length).toBeGreaterThanOrEqual(60);
    // 8 poses x (svg + png + glb + viewer.html) + 1 gltf + 1 landmarks.json
    expect((await readdir(`${out}/varied`)).length).toBe(34);
  });
});
