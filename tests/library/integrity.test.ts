import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { expandSheet, isCameraPresetId, readLibrary, RECOMMENDED_FAMILIES, usedPoseIds } from '@franzenzenhofer/asanakit-engine';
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

  test('every asana lies in the folder of its family and every sheet in sheets/, each under its id', () => {
    const { poseEntries, sheetsAsWritten } = lib;
    const expected = [
      ...[...poseEntries.values()].map(({ value: { family, id } }) => `yoga/${family}/${id}.pose.yaml`),
      ...[...sheetsAsWritten.keys()].map((id) => `sheets/${id}.sheet.yaml`),
    ];
    expect(files.map(({ path }) => path).sort()).toEqual(expected.sort());
  });

  // Steps as they are written, and as they are drawn: a step with both sides is two figures.
  test('ships eight sheets, and every step of them can be drawn', () => {
    const counts = [...lib.sheets.values()].map((sheet) =>
      [sheet.id, sheet.sections.flatMap(({ steps }) => steps).length, expandSheet(sheet).length]);
    expect(counts).toEqual([
      ['ashtanga-finishing', 18, 18], ['ashtanga-primary', 102, 117], ['ashtanga-primary-seated', 31, 40], ['ashtanga-standing', 23, 29],
      ['evening-rest', 10, 13], ['hatha-beginner', 18, 25], ['surya-namaskara-a', 11, 11], ['surya-namaskara-b', 19, 19],
    ]);
  });

  test('every sheet lists exactly the poses its steps use', () => {
    for (const { id, poses: listed, sections } of lib.sheets.values()) {
      expect(listed.map((pose) => pose.id), id).toEqual(usedPoseIds({ sections }));
    }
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

  test('no variation and no sheet was made for another content of a pose', async () => {
    expect((await readLibrary(files, 'the bundled library')).poses.size).toBe(lib.poses.size);
  });
});
