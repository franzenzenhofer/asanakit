import { parseAuthoredSheet, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { olderTadasana, openSite } from '../../tests/site.js';
import { bundledText, libraryHash } from '../../tests/store-documents.js';
import { createVersions } from './versions.js';

const NOBODY_HAS = `sha256:${'0'.repeat(64)}`;
const OLD = await olderTadasana();

/** Pins of `tadasana`, and one step that names none of them. */
const sheetOf = (...entries: readonly string[]): SheetSpecInput => parseAuthoredSheet(
  `asanakit: 3\nkind: sheet\nid: a\nname: A\nsections: [{ name: S, steps: [{ pose: own }] }]\nposes: [{ id: own, name: Own }${entries.map((entry) => `, ${entry}`).join('')}]\n`,
);
const oldPin = `{ id: tadasana, hash: "${OLD.hash}" }`;

describe('older drawings', () => {
  it('are fetched by their hash, once, also for an entry that no step names', async () => {
    const site = await openSite([OLD]);
    const versions = createVersions(site.load);
    expect(await versions.bring(sheetOf(oldPin))).toEqual([]);
    expect(versions.poses()).toMatchObject([{ id: 'tadasana', figure: { aim: { handL: { elevation: 0 } } } }]);
    expect(await Promise.all(versions.places().map((find) => find('tadasana')))).toEqual([OLD.text]);
    await versions.bring(sheetOf(oldPin));
    expect(site.asked).toEqual([OLD.path]);
  });

  it('are fetched for the base of a variation, too', async () => {
    const site = await openSite([OLD]);
    const versions = createVersions(site.load);
    expect(await versions.bring(sheetOf(`{ id: low, name: Low, extends: { id: tadasana, hash: "${OLD.hash}" } }`))).toEqual([]);
    expect(versions.poses()).toHaveLength(1);
  });

  it('are not asked for when the Library has the drawing, or the sheet names none', async () => {
    const site = await openSite([OLD]);
    const versions = createVersions(site.load);
    expect(await versions.bring(sheetOf(`{ id: tadasana, hash: "${await libraryHash('tadasana')}" }`))).toEqual([]);
    expect(await versions.bring({ asanakit: 3, kind: 'sheet', id: 'new', name: 'New' })).toEqual([]);
    expect(site.asked).toEqual([]);
  });

  it('that the site does not know are asked for once, and no other try is offered', async () => {
    const site = await openSite([OLD]);
    const versions = createVersions(site.load);
    const sheet = sheetOf(`{ id: tadasana, hash: "${NOBODY_HAS}" }`);
    expect([await versions.bring(sheet), await versions.bring(sheet)]).toEqual([[], []]);
    expect(site.asked).toHaveLength(1);
    expect(versions.poses()).toEqual([]);
  });

  it.each([
    ['another asana', bundledText('tadasana')],
    ['the page of a network that wants a password', '<!doctype html><title>Welcome</title>'],
  ])('are not taken when %s comes in their place, and the next try can bring them', async (_, text) => {
    const site = await openSite([OLD]);
    const versions = createVersions(site.load);
    site.answerWith(text);
    expect(await versions.bring(sheetOf(oldPin))).toEqual([{ id: 'tadasana', hash: OLD.hash }]);
    expect(versions.poses()).toEqual([]);
    site.answerWith(undefined);
    expect(await versions.bring(sheetOf(oldPin))).toEqual([]);
    expect(versions.poses()).toHaveLength(1);
  });

  it('are asked for once more, past every cache, when what comes first is wrong', async () => {
    const site = await openSite([OLD]);
    const asked: string[] = [];
    // As a cache that has kept the page of a network under this address.
    const versions = createVersions((path, { cache }) => {
      asked.push(cache);
      return cache === 'reload' ? site.load(path) : Promise.resolve(new Response('{"welcome":"to this hotel"}'));
    });
    expect(await versions.bring(sheetOf(oldPin))).toEqual([]);
    expect(versions.poses()).toHaveLength(1);
    expect(asked).toEqual(['default', 'reload']);
  });

  it('cannot be reached without a connection', async () => {
    const versions = createVersions(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await versions.bring(sheetOf(oldPin))).toEqual([{ id: 'tadasana', hash: OLD.hash }]);
  });
});
