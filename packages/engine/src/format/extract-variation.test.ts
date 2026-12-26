import { describe, expect, it } from 'vitest';
import {
  applyVariation, canonicalPose, extractVariation, parseAnyPose, parseAuthoredPose, serializePose,
  type PoseSpecInput, type VariationSpec,
} from './index.js';

const pose = (id: string, more: string): PoseSpecInput => parseAuthoredPose(`{ asanakit: 3, kind: pose, id: ${id}, name: ${id}, ${more} }`);

const BASE = pose('tree', `sanskrit: Vṛkṣāsana, difficulty: 2, tags: [a, b], camera: { azimuth: 30 }, review: { status: draft }, by: Ada, x-base: 1,
  figure: { grounded: false, root: { yaw: 10, pitch: 5 }, joints: { spine: { flex: 3, twist: 4 }, shinL: 60 },
    aim: { neck: { elevation: 80 }, head: { azimuth: 20, elevation: 0 } } },
  props: [{ type: mat }], muscles: { engaged: [quadriceps], stretched: [hamstrings] }`);

/** The base with other values, read as a file of its own. */
const changed = (fields: Partial<PoseSpecInput>, figure: PoseSpecInput['figure'] = {}): PoseSpecInput =>
  ({ ...BASE, id: 'low', name: 'low', ...fields, figure: { ...BASE.figure, ...figure } });

/** What the variation says beside the heading that every one has. */
const said = (of: PoseSpecInput): Partial<VariationSpec> => {
  const { asanakit, kind, id, name, extends: base, ...changes } = extractVariation(BASE, of);
  expect({ asanakit, kind, id, name, base }).toEqual({ asanakit: 3, kind: 'pose', id: of.id, name: of.name, base: { id: 'tree' } });
  return changes;
};

/** The variation leads back to the pose: the same content, and what the pose tells about itself word by word. */
const expectLaw = (of: PoseSpecInput): void => {
  const back = applyVariation(BASE, extractVariation(BASE, of));
  expect(canonicalPose(back)).toBe(canonicalPose(of));
  expect([back.by, back.updated, back.review]).toEqual([of.by, of.updated, of.review]);
};

describe('extractVariation', () => {
  it('says nothing for a pose with the same content', () => {
    const { by, review, 'x-base': own, ...content } = changed({}) as PoseSpecInput & { 'x-base': number };
    expect([by, review, own]).toEqual(['Ada', { status: 'draft' }, 1]);
    expect(said(content)).toEqual({});
    expect(applyVariation(BASE, extractVariation(BASE, content))).toEqual(content);
  });

  it('says every field that is other or new, and null for one that is gone', () => {
    const other = changed({
      sanskrit: undefined, difficulty: undefined, by: undefined, review: undefined, tags: ['a'], breath: 'exhale', camera: 'front', props: [],
    });
    expect(said(other)).toEqual({
      'x-base': 1, sanskrit: null, difficulty: null, tags: ['a'], breath: 'exhale', camera: null, props: null,
    });
    expectLaw(other);
  });

  it('goes into the figure, the root, the bones and the muscles', () => {
    const other = changed(
      { by: undefined, review: undefined, muscles: { stretched: ['hamstrings', 'deltoid'] } },
      { grounded: true, root: { yaw: 90, pitch: 5 }, joints: { spine: { flex: 3, twist: 4 }, shinL: 20, shinR: 7 } },
    );
    expect(said(other)).toEqual({
      'x-base': 1,
      muscles: { engaged: null, stretched: ['hamstrings', 'deltoid'] },
      figure: { grounded: null, root: { yaw: 90 }, joints: { shinL: 20, shinR: 7 } },
    });
    expectLaw(other);
  });

  it('says one null for a map that is gone as a whole', () => {
    const bare = pose('low', 'sanskrit: Vṛkṣāsana, difficulty: 2, tags: [a, b], camera: { azimuth: 30 }, props: [{ type: mat }]');
    expect(said(bare)).toEqual({ figure: null, muscles: null });
    expectLaw(bare);
  });

  it('says a bone that changed between joints and aim once, both ways', () => {
    const other = changed({}, { joints: { spine: { flex: 3, twist: 4 }, neck: 5 }, aim: { head: { azimuth: 20, elevation: 0 }, shinL: { elevation: -90 } } });
    expect(said(other).figure).toEqual({ joints: { neck: 5 }, aim: { shinL: { elevation: -90 } } });
    expectLaw(other);
  });

  it('says null in the map of the base for a bone that is at rest now', () => {
    const other = changed({}, { joints: { spine: { flex: 3, twist: 4 }, neck: 0 }, aim: { head: { azimuth: 20, elevation: 0 } } });
    expect(said(other).figure).toEqual({ joints: { shinL: null }, aim: { neck: null } });
    expectLaw(other);
  });

  it('takes two spellings of one content for the same', () => {
    const other = changed(
      { by: undefined, sanskrit: BASE.sanskrit?.normalize('NFD') },
      { root: { yaw: 10.0000001, pitch: 5, roll: 0 }, joints: { spine: { extend: -3, externalRotation: 4 }, shinL: { flex: 60 }, shinR: 0 } },
    );
    expect(said({ ...other, review: undefined })).toEqual({ 'x-base': 1 });
  });

  it('keeps the words of the pose where it says something', () => {
    const other = changed({}, { joints: { spine: { extend: 8 }, shinL: 60 } });
    expect(said(other).figure).toEqual({ joints: { spine: { extend: 8 } } });
  });

  it('carries the history and the keys of other programs of the pose, at every level, also when the base has the same', () => {
    const joints = { spine: { flex: 3, twist: 4, 'x-s': 1 }, shinL: 60, 'x-j': null };
    const other = changed({ updated: '2026-12-25', props: [{ type: 'mat', ...{ 'x-p': 2 } }] }, { joints });
    const changes = said(other);
    expect(changes).toEqual({
      by: 'Ada', review: { status: 'draft' }, updated: '2026-12-25', 'x-base': 1, props: [{ type: 'mat', 'x-p': 2 }],
      figure: { joints: { spine: { flex: 3, twist: 4, 'x-s': 1 }, 'x-j': null } },
    });
    expect(applyVariation(BASE, extractVariation(BASE, other))).toEqual(other);
  });

  it('gives a variation that a file can hold', () => {
    const variation = extractVariation(BASE, changed({ sanskrit: undefined }, { joints: { neck: 5 }, aim: {} }));
    expect(parseAnyPose(serializePose(variation))).toEqual(variation);
  });

  it('changes neither pose', () => {
    const [base, other] = [structuredClone(BASE), changed({ tags: [] }, { joints: { shinR: 0 } })];
    const before = structuredClone(other);
    extractVariation(base, other);
    expect([base, other]).toEqual([BASE, before]);
  });

  it('refuses what is no whole pose, and names a field the format does not have', () => {
    const variation = extractVariation(BASE, changed({})) as PoseSpecInput;
    expect(() => extractVariation(BASE, variation)).toThrow('the pose "low" is a variation, and extracting a variation needs a whole pose');
    expect(() => extractVariation(variation, BASE)).toThrow('the pose "low" is a variation, and a variation needs a whole pose');
    expect(() => extractVariation(BASE, { ...changed({}), ...{ level: 3 } })).toThrow('level: ');
  });
});
