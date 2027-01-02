import { describe, expect, it } from 'vitest';
import { contentHash, parseAnyPose, parseSheet, resolveSheet, type PoseLibrary, type PoseSpec, type VariationSpec } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from './load.js';
import { newerBase, newerDrawings, oldBase, withOldDrawings } from './old-drawings.js';

const boat = bundledLibrary().poses.get('navasana') as PoseSpec;
const boatHash = await contentHash(boat);
const redrawn: PoseSpec = { ...boat, cues: ['Look at your toes'] };
const poses = new Map([['navasana', redrawn]]);
/** A library in which the boat is not drawn any more as it was when it was published. */
const LATER: PoseLibrary = { poses, posesAsWritten: poses };

const sheetWith = (hash: string): ReturnType<typeof parseSheet> => parseSheet(
  `{ asanakit: 4, kind: sheet, id: week, name: Week, sections: [{ name: All, steps: [{ pose: navasana }] }], poses: [{ id: navasana, hash: "${hash}" }] }`,
);

describe('a sheet made with an older drawing', () => {
  it('gets it from the published versions', async () => {
    const sheet = sheetWith(boatHash);
    const { sheet: { poses: [drawn] } } = await resolveSheet(sheet, await withOldDrawings(LATER, sheet));
    expect(drawn).toMatchObject({ id: 'navasana', cues: boat.cues });
  });

  it('says what is newer, and says nothing when there is nothing newer', async () => {
    expect(await newerDrawings(sheetWith(boatHash), LATER)).toEqual([
      `1 asana has a newer drawing. The sheet is drawn as it was made; to take a new one, write its hash:\n  navasana: ${await contentHash(redrawn)}`,
    ]);
    expect(await newerDrawings(sheetWith(boatHash), bundledLibrary())).toEqual([]);
  });

  it('that was never published stays an error', async () => {
    const sheet = sheetWith(`sha256:${'0'.repeat(64)}`);
    await expect(resolveSheet(sheet, await withOldDrawings(LATER, sheet))).rejects.toThrow('the pose "navasana" has changed since this sheet was made');
  });
});

describe('a variation', () => {
  const made = (base: string): VariationSpec => parseAnyPose(`{ asanakit: 4, kind: pose, id: mine, name: Mine, extends: ${base} }`) as VariationSpec;

  it('without the hash of its base names no published drawing', async () => {
    expect(await oldBase(made('{ id: navasana }'))).toEqual([]);
    expect(await oldBase(made(`{ id: navasana, hash: "${boatHash}" }`))).toEqual([expect.objectContaining({ cues: boat.cues })]);
  });

  it('is told of a newer drawing of its base, and not when there is none', async () => {
    const mine = made(`{ id: navasana, hash: "${boatHash}" }`);
    expect(await newerBase(mine, LATER)).toEqual([expect.stringContaining('its base "navasana" has a newer drawing')]);
    expect(await newerBase(mine, bundledLibrary())).toEqual([]);
    expect(await newerBase(boat, LATER)).toEqual([]);
  });
});

it('a sheet with two older drawings says so of both', async () => {
  const two = parseSheet(`{ asanakit: 4, kind: sheet, id: week, name: Week, sections: [{ name: All, steps: [{ pose: navasana }, { pose: mine }] }],
    poses: [{ id: navasana, hash: "${boatHash}" }, { id: mine, name: Mine, extends: { id: navasana, hash: "${boatHash}" } }] }`);
  const [message] = await newerDrawings(two, LATER);
  expect(message).toMatch(/^2 asanas have a newer drawing\. /);
  expect(message).toContain('\n  mine, made from navasana: sha256:');
});
