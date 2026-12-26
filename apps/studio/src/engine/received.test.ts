import { contentHash, parsePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { bundledAsanas, bundledSheets, ownVariation } from '../../tests/shared-documents.js';
import { olderTadasana, openSite, type Drawing } from '../../tests/site.js';
import { libraryHash as hashOfFile, mixedSheetText, poseText, variationText } from '../../tests/store-documents.js';
import { linkText } from './link-text.js';
import { libraryHash, receive, receivedPose, type Received } from './received.js';
import { createVersions, type Versions } from './versions.js';
import type { Source } from './work.js';

const OLD = await olderTadasana();
const TREE = poseText('tree', 'Tree');
const pin = await hashOfFile('tadasana');

const offline = (): Versions => createVersions(() => Promise.reject(new TypeError('Failed to fetch')));
const siteWith = async (...drawings: readonly Drawing[]): Promise<Versions> => createVersions((await openSite(drawings)).load);

const arrive = async (text: string, versions?: Versions): Promise<Received> => {
  const received = await receive(text, versions);
  if ('fault' in received) throw new Error(received.fault.code);
  return received;
};
const travelled = async (source: Source): Promise<Received> => arrive(await linkText(source), offline());

describe('what came from somebody else', () => {
  it('has the hash that the Library has when it is from there', async () => {
    for (const [id, source] of await bundledSheets()) expect((await travelled(source)).hash, id).toBe(await libraryHash({ kind: 'sheet', id }));
    for (const [id, source] of bundledAsanas().slice(0, 12)) expect((await travelled(source)).hash, id).toBe(await libraryHash({ kind: 'pose', id }));
    expect(await libraryHash({ kind: 'pose', id: 'nobody' })).toBeUndefined();
    expect(await libraryHash({ kind: 'sheet', id: 'nobody' })).toBeUndefined();
    expect(await libraryHash({ kind: 'collection', id: 'hatha-beginner' })).toBeUndefined();
  });

  it('is an asana that can be drawn', async () => {
    const received = await travelled(await ownVariation());
    const { pose, hash } = await receivedPose(received);
    expect(pose).toMatchObject({ id: 'low-mountain', name: 'Low mountain', sanskrit: 'Tāḍāsana' });
    expect(hash).toBe(await contentHash(pose));
  });

  it('brings the bases of its variations, so that it can be kept and copied', async () => {
    const sheet = mixedSheetText({ pin, base: OLD.hash }).replace('extends: { id: tree', 'extends: { id: tadasana');
    expect((await arrive(sheet, await siteWith(OLD))).source).toEqual({ text: sheet, bases: [OLD.text] });
    const asana = variationText('low', 'Low', { base: 'tadasana', hash: OLD.hash });
    expect((await arrive(asana, await siteWith(OLD))).source).toEqual({ text: asana, base: OLD.text });
  });

  it('is refused with the name of an asana that it names and does not carry, whoever else has one with that id', async () => {
    const sheet = mixedSheetText({ base: pin }).replace('extends: { id: tree', 'extends: { id: tadasana');
    expect(await receive(sheet, offline())).toEqual({ fault: { code: 'pose-not-pinned', name: 'Mixed', pose: 'tadasana' } });
    const crow = sheet.replace('- { id: tadasana }', '- { id: my-crow }').replace('- pose: tadasana', '- pose: my-crow');
    expect(await receive(crow, offline())).toEqual({ fault: { code: 'pose-not-pinned', name: 'Mixed', pose: 'my-crow' } });
  });

  it('is refused with the name of a base that nobody has', async () => {
    const text = variationText('low', 'Low', { base: 'tree', hash: await contentHash(parsePose(TREE)) });
    expect(await receive(text, await siteWith())).toEqual({ fault: { code: 'base-missing', name: 'Low', base: 'tree' } });
  });

  it('says which drawing could not be loaded, by the name in the Library or else by the id', async () => {
    const text = variationText('low', 'Low', { base: 'tadasana', hash: OLD.hash });
    expect(await receive(text, offline())).toEqual({ fault: { code: 'not-loaded', names: ['Mountain Pose'] } });
    expect(await receive(text.replace('tadasana', 'gone'), offline())).toEqual({ fault: { code: 'not-loaded', names: ['gone'] } });
  });
});
