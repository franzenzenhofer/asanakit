import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { isCameraPresetId, readLibrary, RECOMMENDED_FAMILIES } from '@franzenzenhofer/asanakit-engine';
import { files } from '@franzenzenhofer/asanakit-library';

const lib = bundledLibrary();
const poses = [...lib.poses.values()];
const poseIds = JSON.parse(await readFile(new URL('pose-ids.json', import.meta.url), 'utf8')) as string[];

/**
 * The metadata quality bar for the bundled library. Every pose that ships is
 * browsable, printable and teachable: family, difficulty, cues and muscle
 * work are not optional extras, they are the product.
 */
describe('bundled library integrity', () => {
  // A pose added or removed on purpose changes pose-ids.json in the same commit.
  test('ships exactly the poses listed in pose-ids.json', () => {
    expect([...lib.poses.keys()].sort()).toEqual(poseIds);
  });

  test('ships the bundled sequences', () => {
    expect(lib.sequences.size).toBeGreaterThanOrEqual(4);
  });

  test.each(poses.map((p) => [p.id, p] as const))('%s meets the metadata bar', (_id, pose) => {
    expect(RECOMMENDED_FAMILIES, 'family').toContain(pose.family);
    expect(pose.difficulty, 'difficulty').toBeGreaterThanOrEqual(1);
    expect(pose.cues.length, 'cues').toBeGreaterThanOrEqual(1);
    // Savasana honestly engages nothing; resting poses may rest completely.
    if (pose.family !== 'restorative' && pose.family !== 'supine') {
      expect(pose.muscles.engaged.length + pose.muscles.stretched.length, 'muscle work').toBeGreaterThanOrEqual(1);
    }
    expect(pose.description, 'description').toBeTruthy();
    const camera = pose.camera;
    expect(typeof camera === 'string' ? isCameraPresetId(camera) : typeof camera.azimuth === 'number', 'camera').toBe(true);
  });

  test.each(poses.map((p) => [p.id, p] as const))('%s has sanskrit', (_id, pose) => {
    expect(pose.sanskrit).toBeTruthy();
  });

  test('no pose has two equal names', () => {
    const repeated = poses.flatMap(({ id, name, sanskrit, translation, aliases }) => {
      const names = [name, sanskrit, translation, ...aliases].flatMap((text) => (text === undefined ? [] : [text.toLowerCase()]));
      return names.filter((text, i) => names.indexOf(text) !== i).map((text) => `${id}: ${text}`);
    });
    expect(repeated).toEqual([]);
  });

  test('no variation was made for another content of its base', async () => {
    expect((await readLibrary(files, 'the bundled library')).poses.size).toBe(lib.poses.size);
  });

  test('every sequence step resolves and expands', () => {
    for (const sequence of lib.sequences.values()) {
      for (const section of sequence.sections) {
        for (const step of section.steps) {
          expect(lib.poses.has(step.pose), `${sequence.id} -> ${step.pose}`).toBe(true);
        }
      }
    }
  });
});
