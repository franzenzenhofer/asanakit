import { describe, expect, it } from 'vitest';
import {
  contentHash, FormatError, isVariation, isWhole, parseAnyPose, parsePose, parseSheet, serializeSheet, type AnyPose, type ContentHash, type PoseSpec, type SheetSpec,
} from '../format/index.js';
import { expandSheet, outdatedPins, packSheet, resolveSheet, type PoseLibrary } from './index.js';

const NOBODY: ContentHash = `sha256:${'0'.repeat(64)}`;

const poseOf = (fields: string): PoseSpec => parsePose(`{ asanakit: 3, kind: pose, ${fields} }`);

const TREE = poseOf('id: tree, name: Tree, by: Mira, shows: left, figure: { joints: { shinL: 60, thighL: 30 } }');
const NEW_TREE = poseOf('id: tree, name: Tree, shows: left, figure: { joints: { shinL: 75, thighL: 30 } }');
const PALM = poseOf('id: palm, name: Palm');
/** A teacher's own asana: nobody else has it. */
const OWN = poseOf('id: own-x1, name: Own, figure: { joints: { neck: 10 } }');

const [treeHash, newTreeHash, palmHash, ownHash] = await Promise.all([TREE, NEW_TREE, PALM, OWN].map((pose) => contentHash(pose))) as
  [ContentHash, ContentHash, ContentHash, ContentHash];

const libraryOf = (poses: readonly PoseSpec[], versions: readonly PoseSpec[] = []): PoseLibrary => {
  const byId = new Map(poses.map((pose) => [pose.id, pose]));
  return { poses: byId, posesAsWritten: new Map<string, AnyPose>(byId), versions };
};

const BEFORE = libraryOf([TREE, PALM]);
/** The tree was redrawn, and the caller has brought the version from before. */
const AFTER = libraryOf([NEW_TREE, PALM], [TREE]);

const pin = (id: string, hash: string): string => `{ id: ${id}, hash: "${hash}" }`;
const variation = (id: string, base: string, hash: string, more = ''): string =>
  `{ id: ${id}, name: Mine, extends: { id: ${base}, hash: "${hash}" }, figure: { joints: { shinL: 40 } }${more} }`;

const sheetOf = (poses: readonly string[], steps: readonly string[]): SheetSpec => parseSheet([
  'asanakit: 3', 'kind: sheet', 'id: week', 'name: Week', 'poses:', ...poses.map((pose) => `  - ${pose}`),
  'sections:', '  - name: All', '    steps:', ...steps.map((pose) => `      - { pose: ${pose} }`), '',
].join('\n'));

const problemsOf = async (work: Promise<unknown>): Promise<unknown> => {
  const error: unknown = await work.then(() => undefined, (reason: unknown) => reason);
  if (!(error instanceof FormatError)) throw new Error('this should be a FormatError', { cause: error });
  return error.problems;
};

/** The two packings, each written to a text and read again, as a link and a file are. */
const bothOf = async (sheet: SheetSpec, library: PoseLibrary, own: readonly PoseSpec[] = []): Promise<{ readonly pins: SheetSpec; readonly full: SheetSpec }> => {
  const travelled = async (packing: 'pins' | 'full'): Promise<SheetSpec> => parseSheet(serializeSheet(await packSheet(sheet, packing, library, own)));
  return { pins: await travelled('pins'), full: await travelled('full') };
};

const EMPTY = libraryOf([]);

describe('the two packings of a sheet', () => {
  it.each([
    ['of the library', [pin('tree', treeHash), pin('palm', palmHash)], ['tree', 'palm'], BEFORE],
    ['with an own asana', ['{ id: own-x1, name: Own, figure: { joints: { neck: 10 } } }', pin('palm', palmHash)], ['own-x1', 'palm'], BEFORE],
    ['with one asana in several steps', [pin('tree', treeHash)], ['tree', 'tree', 'tree'], BEFORE],
    ['with a variation', [variation('mine', 'tree', treeHash)], ['mine'], BEFORE],
    ['with a variation whose base was redrawn', [variation('mine', 'tree', treeHash)], ['mine'], AFTER],
    ['with a pin of an older drawing', [pin('tree', treeHash)], ['tree'], AFTER],
    ['with the new drawing beside a variation of the old one', [pin('tree', newTreeHash), variation('mine', 'tree', treeHash)], ['tree', 'mine'], AFTER],
    ['with a variation of an own asana', [variation('mine', 'own-x1', ownHash)], ['mine'], BEFORE],
  ])('%s have one hash, and can be packed again and again', async (_, poses, steps, library) => {
    const { pins, full } = await bothOf(sheetOf(poses, steps), library, [OWN]);
    expect(full.poses.every(isWhole)).toBe(true);
    const { sheet: drawn } = await resolveSheet(full, EMPTY);
    expect(drawn.poses).toEqual((await resolveSheet(pins, library)).sheet.poses.map((pose) => ({ ...pose, derivedFrom: expect.anything() as unknown })));
    const hash = await contentHash(full);
    const again = [await packSheet(pins, 'full', library), await packSheet(full, 'pins', library), await packSheet(full, 'full', EMPTY)];
    for (const packed of again) expect(await contentHash(packed)).toBe(hash);
    expect(await contentHash((await resolveSheet(pins, library)).sheet)).toBe(hash);
  });
});

describe('pins', () => {
  const packed = async (poses: readonly string[], steps: readonly string[], library = BEFORE, own: readonly PoseSpec[] = []): Promise<SheetSpec['poses']> =>
    (await packSheet(sheetOf(poses, steps), 'pins', library, own)).poses;

  it('take the place of every pose the library has, as it is now or as it was', async () => {
    const carried = '{ id: tree, name: Tree, shows: left, figure: { joints: { shinL: 60, thighL: 30 } } }';
    expect(await packed([carried], ['tree'])).toEqual([{ id: 'tree', hash: treeHash }]);
    expect(await packed([carried], ['tree'], AFTER)).toEqual([{ id: 'tree', hash: treeHash }]);
    // Nobody has said that this was ever a drawing of the library, so the reader may not find it.
    expect(await packed([carried], ['tree'], libraryOf([NEW_TREE]))).toMatchObject([{ id: 'tree', name: 'Tree' }]);
  });

  it('need nobody to have the pose of a pin', async () => {
    expect(await packed([pin('gone', NOBODY)], ['gone'])).toEqual([{ id: 'gone', hash: NOBODY }]);
  });

  it('leave a variation as it is written when the reader finds its base', async () => {
    const mine = variation('mine', 'tree', treeHash);
    expect((await packed([mine], ['mine'])).every((entry) => isVariation(entry as AnyPose))).toBe(true);
    const own = '{ id: own-x1, name: Own, figure: { joints: { neck: 10 } } }';
    const [first, second] = await packed([variation('mine', 'own-x1', ownHash), own], ['mine', 'own-x1']);
    expect(first).toMatchObject({ extends: { id: 'own-x1' } });
    expect(second).toMatchObject({ id: 'own-x1', name: 'Own' });
  });

  it('write a variation out when the reader cannot find its base, and say what it was made from', async () => {
    const written = { id: 'mine', figure: { joints: { neck: 10, shinL: 40 } }, derivedFrom: [{ id: 'own-x1', name: 'Own', hash: ownHash }] };
    expect(await packed([variation('mine', 'own-x1', ownHash)], ['mine'], BEFORE, [OWN])).toMatchObject([written]);
    // Its base is in the list, but no step shows it: one whole pose is less than a base and a variation.
    const own = '{ id: own-x1, name: Own, figure: { joints: { neck: 10 } } }';
    expect(await packed([variation('mine', 'own-x1', ownHash), own], ['mine'])).toMatchObject([written]);
  });
});

describe('a packing for a link', () => {
  /** In the library `base` is a variation of `root`, so nobody can make a variation of it by its id. */
  const ROOT = poseOf('id: root, name: Root');
  const BASE = poseOf('id: base, name: Base, figure: { joints: { shinL: 60 } }');
  const layered: PoseLibrary = {
    poses: new Map([['root', ROOT], ['base', BASE]]),
    posesAsWritten: new Map<string, AnyPose>([['root', ROOT], ['base', parseAnyPose('{ asanakit: 3, kind: pose, id: base, name: Base, extends: { id: root }, figure: { joints: { shinL: 60 } } }')]]),
  };

  it('can be opened: a variation is written out when its base becomes a pin that cannot be a base', async () => {
    const carried = '{ id: base, name: Base, figure: { joints: { shinL: 60 } } }';
    const sheet = sheetOf([carried, variation('mine', 'base', await contentHash(BASE))], ['base', 'mine']);
    const { pins, full } = await bothOf(sheet, layered);
    expect(pins.poses).toMatchObject([{ id: 'base', hash: await contentHash(BASE) }, { id: 'mine', figure: { joints: { shinL: 40 } }, derivedFrom: [{ id: 'base' }] }]);
    expect(await contentHash((await resolveSheet(pins, layered)).sheet)).toBe(await contentHash((await resolveSheet(full, EMPTY)).sheet));
  });
});

describe('the keys of another program', () => {
  it('of a pin and of a base come along when everything is written out', async () => {
    const mine = `{ id: mine, name: Mine, extends: { id: tree, hash: "${treeHash}", x-from: 1 }, x-mine: 2 }`;
    const { full } = await bothOf(sheetOf([`{ id: tree, hash: "${treeHash}", x-caption: Local }`, mine], ['tree', 'mine']), BEFORE);
    expect(full.poses).toMatchObject([{ id: 'tree', name: 'Tree', 'x-caption': 'Local' }, { id: 'mine', 'x-mine': 2, derivedFrom: [{ id: 'tree', 'x-from': 1 }] }]);
  });

  it('of a pose go to the pin that takes its place', async () => {
    const { pins, full } = await bothOf(sheetOf(['{ id: palm, name: Palm, x-caption: Local }'], ['palm']), BEFORE);
    expect(pins.poses).toEqual([{ id: 'palm', hash: palmHash, 'x-caption': 'Local' }]);
    expect(full.poses).toMatchObject([{ name: 'Palm', 'x-caption': 'Local' }]);
  });

  it('that a pin has no place for keep the pose in the sheet', async () => {
    const carried = '{ id: palm, name: Palm, figure: { x-note: Mine } }';
    expect((await bothOf(sheetOf([carried], ['palm']), BEFORE)).pins.poses).toMatchObject([{ name: 'Palm', figure: { 'x-note': 'Mine' } }]);
    // The library has the same key in the same place, so nothing is lost.
    const library = libraryOf([poseOf('id: palm, name: Palm, figure: { x-note: Mine }')]);
    expect((await bothOf(sheetOf([carried], ['palm']), library)).pins.poses).toEqual([{ id: 'palm', hash: palmHash }]);
  });
});

describe('everything', () => {
  it('leaves out what no step names, also when nobody has it', async () => {
    const { poses } = await packSheet(sheetOf([pin('gone', NOBODY), pin('palm', palmHash)], ['palm']), 'full', BEFORE);
    expect(poses.map(({ id }) => id)).toEqual(['palm']);
  });

  it('keeps the trail of a variation and puts its base at the end', async () => {
    const trail = `, derivedFrom: [{ id: first, name: First, hash: "${NOBODY}" }]`;
    const { poses: [mine] } = await packSheet(sheetOf([variation('mine', 'tree', treeHash, trail)], ['mine']), 'full', BEFORE);
    expect(mine).toMatchObject({ derivedFrom: [{ id: 'first', name: 'First', hash: NOBODY }, { id: 'tree', name: 'Tree', hash: treeHash, by: 'Mira' }] });
    expect(mine).not.toHaveProperty('extends');
  });

  it('never takes the present drawing in place of the one that was meant', async () => {
    const sheet = sheetOf([pin('tree', treeHash), variation('mine', 'tree', treeHash), pin('gone', NOBODY)], ['tree', 'mine', 'gone']);
    expect(await problemsOf(packSheet(sheet, 'full', libraryOf([NEW_TREE])))).toMatchObject([
      { code: 'pose-changed', path: ['poses', 0, 'hash'], pose: 'tree', hash: treeHash, found: newTreeHash },
      { code: 'base-changed', path: ['poses', 1, 'extends', 'hash'], base: 'tree', hash: treeHash },
      { code: 'unknown-pose', path: ['poses', 2, 'id'], pose: 'gone' },
    ]);
  });

  it('does not say which drawing a pin without a hash means', async () => {
    const sheet = sheetOf(['{ id: tree }'], ['tree']);
    for (const packing of ['pins', 'full'] as const) {
      expect(await problemsOf(packSheet(sheet, packing, BEFORE))).toMatchObject([{ code: 'pose-not-pinned', pose: 'tree', found: treeHash }]);
    }
  });

  it('carries a sheet that cannot be drawn yet: whoever opens it is told, as its author was', async () => {
    const sheet = sheetOf([pin('palm', palmHash)], ['palm, side: left']);
    expect((await packSheet(sheet, 'full', BEFORE)).poses).toMatchObject([{ name: 'Palm' }]);
  });

  it('leaves the sheet it was given as it is', async () => {
    const sheet = sheetOf([pin('tree', treeHash), variation('mine', 'tree', treeHash)], ['tree', 'mine']);
    const before = structuredClone(sheet);
    await packSheet(sheet, 'full', BEFORE);
    expect(sheet).toEqual(before);
  });
});

it('a sheet with an older drawing is drawn with it, and nothing of the new one', async () => {
  const sheet = sheetOf([pin('tree', treeHash), variation('mine', 'tree', treeHash)], ['tree', 'mine']);
  const drawn = expandSheet((await resolveSheet(sheet, AFTER)).sheet).map(({ pose }) => pose.figure.joints);
  expect(drawn).toEqual([{ shinL: 60, thighL: 30 }, { shinL: 40, thighL: 30 }]);
  expect(await outdatedPins(sheet, AFTER)).toHaveLength(2);
});
