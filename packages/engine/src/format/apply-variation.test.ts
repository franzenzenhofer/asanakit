import { describe, expect, it } from 'vitest';
import {
  applyVariation, completePose, contentHash, parseAnyPose, parseAuthoredPose, parsePose, type PoseSpecInput, type VariationSpec,
} from './index.js';

const pose = (id: string, more: string): PoseSpecInput => parseAuthoredPose(`{ asanakit: 3, kind: pose, id: ${id}, name: ${id}, ${more} }`);
const variation = (more = ''): VariationSpec =>
  parseAnyPose(`{ asanakit: 3, kind: pose, id: low, name: low, extends: { id: tree }, ${more} }`) as VariationSpec;

const TREE = `sanskrit: Vṛkṣāsana, difficulty: 2, tags: [a, b], camera: { azimuth: 30, elevation: 10 }, shows: left, source: Book,
  figure: {
    grounded: false, root: { yaw: 10, pitch: 5, position: [1, 0, 0] },
    joints: { spine: { flex: 3, twist: 4 }, shinL: 60 }, aim: { neck: { elevation: 80 }, head: { azimuth: 20, elevation: 0 } } },
  props: [{ type: mat }], muscles: { engaged: [quadriceps], stretched: [hamstrings] }`;
const BASE = pose('tree', TREE);

/** What comes out of the base and these changes. */
const applied = (more?: string): PoseSpecInput => applyVariation(BASE, variation(more));

describe('applyVariation', () => {
  it('without a change gives the base under the id and the name of the variation', () => {
    expect(applied()).toEqual({ ...BASE, id: 'low', name: 'low' });
  });

  it('replaces single values, and lists and the camera as a whole', () => {
    expect(applied('difficulty: 4, tags: [c], camera: { azimuth: 90 }, props: []')).toEqual({
      ...applied(), difficulty: 4, tags: ['c'], camera: { azimuth: 90 }, props: undefined,
    });
  });

  it('merges the root and the muscles key by key', () => {
    const { figure, muscles } = applied('figure: { root: { yaw: 90 } }, muscles: { engaged: [deltoid] }');
    expect(figure?.root).toEqual({ yaw: 90, pitch: 5, position: [1, 0, 0] });
    expect(muscles).toEqual({ engaged: ['deltoid'], stretched: ['hamstrings'] });
  });

  it('merges bones one by one, each as a whole', () => {
    const { figure } = applied('figure: { joints: { spine: { abduct: 5 }, shinR: 7 }, aim: { head: { elevation: 5 } } }');
    expect(figure?.joints).toEqual({ spine: { abduct: 5 }, shinL: 60, shinR: 7 });
    expect(figure?.aim).toEqual({ neck: { elevation: 80 }, head: { elevation: 5 } });
  });

  it('lets a bone change between joints and aim, both ways', () => {
    const { figure } = applied('figure: { joints: { neck: 5 }, aim: { shinL: { elevation: -90 } } }');
    expect(figure?.joints).toEqual({ spine: { flex: 3, twist: 4 }, neck: 5 });
    expect(figure?.aim).toEqual({ head: { azimuth: 20, elevation: 0 }, shinL: { elevation: -90 } });
    expect(() => completePose(applied('figure: { joints: { neck: 5 }, aim: { shinL: { elevation: 0 } } }'))).not.toThrow();
  });

  it('takes away what is null, so that the default counts again', () => {
    const taken = applied('sanskrit: null, tags: null, camera: null, muscles: null, figure: { grounded: null, root: { yaw: null }, joints: { spine: null }, aim: null }');
    const left = 'difficulty: 2, shows: left, source: Book, props: [{ type: mat }]';
    expect(taken).toEqual(pose('low', `${left}, figure: { root: { pitch: 5, position: [1, 0, 0] }, joints: { shinL: 60 } }`));
    expect(applied('figure: null').figure).toBeUndefined();
  });

  it('takes a bone away only from the map that says null, and minds nothing that is not there', () => {
    expect(applied('figure: { joints: { neck: null }, aim: { spine: null } }, translation: null')).toEqual(applied());
  });

  it('takes a default that is written as a change', () => {
    const { camera, figure } = applied('camera: front, figure: { grounded: true, root: { yaw: 0 } }');
    expect([camera, figure?.grounded, figure?.root]).toEqual([undefined, undefined, { pitch: 5, position: [1, 0, 0] }]);
  });

  it('takes no history and no key of another program from the base, and keeps those of the variation', () => {
    const base = pose('tree', `${TREE}, x-a: 1, updated: 2026-12-01, by: Ada, review: { status: draft }`);
    const deep: PoseSpecInput = { ...base, figure: { ...base.figure, joints: { ...base.figure?.joints, ...{ 'x-b': 1 } } } };
    expect(applyVariation(deep, variation())).toEqual(applied());
    expect(applyVariation(deep, variation('x-c: null, by: Bea, figure: { x-d: 2 }'))).toEqual({ ...applied(), by: 'Bea', 'x-c': null, figure: { ...applied().figure, 'x-d': 2 } });
  });

  it('gives the same for a base with all its defaults written out', () => {
    const more = 'difficulty: null, figure: { aim: { shinL: { elevation: 0 } } }';
    expect(applyVariation(completePose(BASE), variation(more))).toEqual(applied(more));
  });

  it('changes neither document', () => {
    const [base, own] = [structuredClone(BASE), variation('figure: { aim: { shinL: { elevation: 0 } } }')];
    const before = structuredClone(own);
    applyVariation(base, own);
    expect([base, own]).toEqual([BASE, before]);
  });

  it('refuses another base than the one that is named, and a base that is a variation', () => {
    expect(() => applyVariation(pose('oak', ''), variation())).toThrow('"low" is a variation of "tree", not of "oak"');
    expect(() => applyVariation(variation() as PoseSpecInput, variation())).toThrow('the pose "low" is a variation, and a variation needs a whole pose');
  });
});

it('a variation and its written-out form have one hash', async () => {
  const written = parsePose(`{ asanakit: 3, kind: pose, id: low, name: low, sanskrit: Vṛkṣāsana, tags: [a, b], camera: { azimuth: 30, elevation: 10 },
    shows: left, source: Book, props: [{ type: mat }], muscles: { engaged: [quadriceps], stretched: [hamstrings] }, by: Cy, figure: {
      grounded: false, root: { yaw: 10, pitch: 5, position: [1, 0, 0] },
      joints: { spine: { flex: 3, twist: 4 }, neck: { extend: -5 } }, aim: { head: { azimuth: 20, elevation: 0 }, shinL: { elevation: -90, twist: 0 } } } }`);
  const whole = applied('difficulty: null, figure: { joints: { neck: 5 }, aim: { shinL: { elevation: -90 } } }');
  expect(await contentHash(whole)).toBe(await contentHash(written));
  expect(await contentHash(whole)).not.toBe(await contentHash(applied()));
});
