import { describe, expect, test } from 'vitest';
import { DEFAULT_RIG, type KinematicPose, solveSkeleton } from '@franzenzenhofer/asanakit-engine';
import * as browser from '../index.js';
import { exportGlb, exportGltf } from './index.js';

const POSE: KinematicPose = {
  root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 },
  joints: { upperArmL: { abduct: 90 }, shinR: 45 },
  world: {},
  grounded: true,
};

const SKELETON = solveSkeleton(POSE, DEFAULT_RIG);

// First in the file: after one export through the Node entry the FileReader stays.
describe('the entry for browsers, in Node', () => {
  test.each([
    ['exportGlb', browser.exportGlb],
    ['exportGltf', browser.exportGltf],
  ])('%s names the entry that works there', async (_name, run) => {
    await expect(run(SKELETON)).rejects.toThrow('@franzenzenhofer/asanakit-three/node');
  });
});

describe('exportGlb', () => {
  test('produces a valid GLB container', async () => {
    const glb = await exportGlb(SKELETON);
    const header = new DataView(glb.buffer);
    expect(new TextDecoder().decode(glb.slice(0, 4))).toBe('glTF');
    expect(header.getUint32(4, true)).toBe(2); // glTF 2.0
    expect(header.getUint32(8, true)).toBe(glb.byteLength); // declared length matches
    expect(glb.byteLength % 4).toBe(0); // chunk alignment
  });

  test('gives plain bytes, which a browser has too, and no Buffer of Node', async () => {
    expect(Object.getPrototypeOf(await exportGlb(SKELETON))).toBe(Uint8Array.prototype);
  });

  test('contains a node for every bone', async () => {
    const gltf = JSON.parse(await exportGltf(SKELETON)) as { nodes?: { name?: string }[] };
    const names = (gltf.nodes ?? []).map((n) => n.name);
    expect(names).toContain('bone:thighL');
    expect(names).toContain('bone:head');
    expect(names.filter((n) => n?.startsWith("bone:"))).toHaveLength(21);
  });

  test('is deterministic: the same skeleton exports identical bytes', async () => {
    const a = await exportGlb(SKELETON);
    const b = await exportGlb(SKELETON);
    // Not toEqual: it takes seconds for this many bytes on a slow machine.
    expect(Buffer.compare(a, b)).toBe(0);
  });
});
