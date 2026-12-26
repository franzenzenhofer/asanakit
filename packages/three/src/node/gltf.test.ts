import { describe, expect, test, vi } from 'vitest';
import { completePose, defaultProp, solvePose } from '@franzenzenhofer/asanakit-engine';
import * as browser from '../index.js';
import { exportGlb, exportGltf } from './index.js';

const SKELETON = solvePose(
  completePose({
    asanakit: 3, kind: 'pose', id: 'bent', name: 'Bent', figure: { joints: { upperArmL: { abduct: 90 }, shinR: 45 } },
  }),
);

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

  test('prints nothing: a command line writes to the same screen', async () => {
    const warn = vi.spyOn(console, 'warn');
    await exportGlb(SKELETON, { props: (['mat', 'chair', 'strap', 'wall'] as const).map(defaultProp) });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test('is deterministic: the same skeleton exports identical bytes', async () => {
    const a = await exportGlb(SKELETON);
    const b = await exportGlb(SKELETON);
    // Not toEqual: it takes seconds for this many bytes on a slow machine.
    expect(Buffer.compare(a, b)).toBe(0);
  });
});
