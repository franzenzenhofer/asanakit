import { describe, expect, test } from 'vitest';
import { MUSCLES } from '../anatomy/muscles.js';
import { CAMERA_PRESET_IDS, isCameraPresetId } from '../core/camera.js';
import { JOINT_AXES } from '../core/types.js';
import { jsonSchema } from './json-schema.js';
import { MUSCLE_IDS, PAPER_IDS, PAPERS, STYLE_IDS } from './vocabulary.js';
import { isStyleId, STYLES } from '../render/styles.js';

describe('the vocabulary', () => {
  test.each<{ kind: string; ids: readonly string[]; table: Record<string, { readonly id: string }> }>([
    { kind: 'style', ids: STYLE_IDS, table: STYLES },
    { kind: 'paper', ids: PAPER_IDS, table: PAPERS },
    { kind: 'muscle', ids: MUSCLE_IDS, table: MUSCLES },
  ])('every $kind id has one entry that carries the same id', ({ ids, table }) => {
    expect(Object.keys(table).sort()).toEqual([...ids].sort());
    for (const [key, entry] of Object.entries(table)) expect(entry.id).toBe(key);
  });

  test('the axes of a joint are the keys that the schema takes, no more and no fewer', () => {
    const { $defs } = jsonSchema('pose') as { $defs: { jointValue: { anyOf: { properties?: object }[] } } };
    const keys = $defs.jointValue.anyOf.flatMap(({ properties }) => Object.keys(properties ?? {}));
    expect(keys).toEqual([...JOINT_AXES]);
  });

  test('only a word of the list is a style or a camera, not every name that an object of the language has', () => {
    expect(STYLE_IDS.every(isStyleId) && CAMERA_PRESET_IDS.every(isCameraPresetId)).toBe(true);
    for (const word of ['toString', 'constructor']) expect([isStyleId(word), isCameraPresetId(word)]).toEqual([false, false]);
  });
});
