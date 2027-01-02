import { describe, expect, it } from 'vitest';
import { bundledText, libraryHash, poseText, sheetText, variationText } from '../../../tests/store-documents.js';
import type { ContentHash } from '../../engine/documents.js';
import type { StoredObject } from '../../store/record.js';
import { inStyle, openAsana } from './open-asana.js';

const HASH: ContentHash = `sha256:${'a'.repeat(64)}`;
const TIME = '2026-12-26T08:00:00.000Z';

const stored = (text: string, more: Partial<StoredObject> = {}): StoredObject =>
  ({ kind: 'pose', id: 'tadasana', name: 'Mine', text, hash: HASH, earlierHashes: [], createdAt: TIME, changedAt: TIME, origin: 'made-here', ...more });

describe('an asana that is opened', () => {
  it('is the one of the library at once, and while the store cannot be asked', () => {
    for (const answer of [undefined, { value: undefined }, { fault: { code: 'insecure-page' } }] as const) {
      expect(openAsana('tadasana', answer)).toMatchObject({ origin: 'library', view: { pose: { name: 'Mountain Pose' } } });
      expect(openAsana('monday', answer)).toBeUndefined();
    }
  });

  it('is the own one when there is one', () => {
    const own = openAsana('tadasana', { value: stored(poseText('tadasana', 'Mine'), { origin: 'received' }) });
    expect(own).toMatchObject({ origin: 'received', view: { pose: { name: 'Mine' }, hash: HASH } });
    expect(own).not.toHaveProperty('parent');
  });

  it('knows what a variation was made from', async () => {
    const text = variationText('mine', 'Mine', { base: 'tadasana', hash: await libraryHash('tadasana') });
    expect(openAsana('mine', { value: stored(text, { base: bundledText('tadasana') }) })?.parent).toEqual({ id: 'tadasana', name: 'Mountain Pose' });
  });

  it('is none when the own one is damaged, whatever the library has', () => {
    const object = { kind: 'pose', id: 'tadasana', why: { code: 'damaged-record' }, stored: {} } as const;
    expect(openAsana('tadasana', { fault: { code: 'unreadable', object } })).toBeUndefined();
  });

  it('brings what a copy of it is made from', async () => {
    const own = stored(variationText('mine', 'Mine', { base: 'tadasana', hash: await libraryHash('tadasana') }), { base: bundledText('tadasana') });
    expect(openAsana('mine', { value: own })?.source).toBe(own);
    expect(openAsana('tadasana', undefined)?.source.text).toContain('name: Mountain Pose\n');
  });

  it('can be put into a sheet: one of the library by its hash, an own one with everything it says', async () => {
    const hash = await libraryHash('tadasana');
    expect(openAsana('tadasana', undefined)?.pick).toMatchObject({ isOwn: false, entry: { id: 'tadasana', hash } });
    const own = stored(variationText('mine', 'Mine', { base: 'tadasana', hash }), { base: bundledText('tadasana') });
    expect(openAsana('mine', { value: own })?.pick).toMatchObject({ isOwn: true, entry: { id: 'mine', extends: { id: 'tadasana', hash } }, base: own.base });
  });

  it('is never a sheet', () => {
    expect(() => openAsana('monday', { value: stored(sheetText('monday', 'Monday', ['tree', 'warrior'])) })).toThrow('is no asana');
  });
});

it('an asana gets the style of the settings, and none before they are known', () => {
  const asana = openAsana('tadasana', undefined);
  expect(inStyle(asana, 'solid')).toEqual({ ...asana, view: { ...asana?.view, style: 'solid' } });
  expect(inStyle(asana, undefined)).toBe(asana);
  expect(inStyle(undefined, 'solid')).toBeUndefined();
});
