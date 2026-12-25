import { describe, expect, test } from 'vitest';
import {
  applyVariation, bundledLibrary, extractVariation, parseAnyPose, samePose, serializePose, type PoseSpec, type VariationSpec,
} from '@franzenzenhofer/asanakit';

const POSES = [...bundledLibrary().poses.values()];

/** Every ordered pair of one family, a pose with itself among them. */
const PAIRS = POSES.flatMap((base) => POSES.filter(({ family }) => family === base.family).map((pose) => ({ base, pose })));

/** Each pose with the next one, which is of another family now and then. */
const NEIGHBOURS = POSES.map((base, index) => ({ base, pose: POSES[(index + 1) % POSES.length] as PoseSpec }));

const leadsBack = (base: PoseSpec, variation: VariationSpec, pose: PoseSpec): boolean => {
  const back = applyVariation(base, variation);
  return samePose(back, pose) && back.by === pose.by && back.updated === pose.updated
    && JSON.stringify(back.review) === JSON.stringify(pose.review);
};

const HEADING: ReadonlySet<string> = new Set(['asanakit', 'kind', 'id', 'name', 'extends']);

/** The maps of a variation in which every entry is a change of its own. */
const MERGED: ReadonlySet<string> = new Set(['figure', 'figure.root', 'figure.joints', 'figure.aim', 'muscles']);

type Fields = Readonly<Record<string, unknown>>;

/** The map again and again, each time without one of its changes, with the path of that change. */
const withoutOne = (fields: Fields, path = ''): { readonly left: string; readonly rest: Fields }[] =>
  Object.entries(fields).filter(([key]) => path !== '' || !HEADING.has(key)).flatMap(([key, value]) => {
    const here = `${path}${key}`;
    if (MERGED.has(here) && value !== null) {
      return withoutOne(value as Fields, `${here}.`).map(({ left, rest }) => ({ left, rest: { ...fields, [key]: rest } }));
    }
    return [{ left: here, rest: Object.fromEntries(Object.entries(fields).filter(([other]) => other !== key)) }];
  });

describe('a variation taken from two bundled poses', () => {
  test('leads back to the pose, for every ordered pair of one family', () => {
    expect(PAIRS.length).toBeGreaterThan(POSES.length);
    const lost = PAIRS.filter(({ base, pose }) => !leadsBack(base, extractVariation(base, pose), pose));
    expect(lost.map(({ base, pose }) => `${pose.id} from ${base.id}`)).toEqual([]);
  });

  test('is empty for a pose and itself', () => {
    for (const pose of POSES) {
      const { asanakit, kind, id, name, by, updated, review } = pose;
      const history = Object.fromEntries(Object.entries({ by, updated, review }).filter(([, value]) => value !== undefined));
      expect(extractVariation(pose, pose)).toEqual({ asanakit, kind, id, name, extends: { id }, ...history });
    }
  });

  test('is the smallest: without any one of its changes it leads somewhere else', () => {
    const changes = NEIGHBOURS.flatMap(({ base, pose }) =>
      withoutOne(extractVariation(base, pose)).map(({ left, rest }) => ({ base, pose, left, rest: rest as unknown as VariationSpec })));
    expect(changes.length).toBeGreaterThan(5 * POSES.length);
    const needless = changes.filter(({ base, pose, rest }) => leadsBack(base, rest, pose));
    expect(needless.map(({ base, pose, left }) => `${left} of ${pose.id} from ${base.id}`)).toEqual([]);
  });

  test('can be written to a file and read again', () => {
    for (const { base, pose } of NEIGHBOURS) {
      const variation = extractVariation(base, pose);
      expect(parseAnyPose(serializePose(variation))).toEqual(variation);
    }
  });
});
