import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { bundledAsanas, bundledSheets, ownVariation, sheetOfLongest, sheetOfOwn } from '../../tests/shared-documents.js';
import { poseText } from '../../tests/store-documents.js';
import { readDocument } from '../engine/documents.js';
import { identify } from '../engine/identity.js';
import { libraryText } from '../engine/library-text.js';
import type { Source } from '../engine/work.js';
import { LINK_BUDGET, packLink, readLink, type LinkReading } from './codec.js';

const HOME = 'https://asanakit.franzai.com/';

const linkOf = async (source: Source): Promise<string> => {
  const packed = await packLink(source, HOME);
  if ('fault' in packed) throw new Error(packed.fault.code);
  return packed.link;
};

const opened = async (link: string): Promise<Extract<LinkReading, { readonly text: string }>> => {
  const reading = await readLink(link);
  if ('fault' in reading) throw new Error(reading.fault.code);
  return reading;
};

const faultOf = async (link: string): Promise<unknown> => {
  const reading = await readLink(link);
  return 'fault' in reading ? reading.fault : undefined;
};

const hashOf = async ({ text, base }: Source): Promise<string> => {
  const reading = readDocument(text);
  if ('fault' in reading) throw new Error(reading.fault.code);
  // A file of the library may leave out the hash of the base; written out it has the same content.
  if (base !== undefined) return hashOf({ text: (await opened(await linkOf({ text, base }))).text });
  const identity = await identify(reading.document, [libraryText]);
  if ('fault' in identity) throw new Error(identity.fault.code);
  return identity.hash;
};

/** A link around any bytes, as somebody could make it by hand. */
const linkAround = (bytes: Uint8Array): string => `${HOME}#/i/1.${Buffer.from(bytes).toString('base64url')}`;
const linkTo = (text: string): string => linkAround(deflateSync(text));

describe('a link', () => {
  it('brings back every bundled sheet with the same content', async () => {
    const sheets = await bundledSheets();
    expect(sheets).toHaveLength(4);
    for (const [id, source] of sheets) {
      const link = await linkOf(source);
      expect(link).toMatch(/^https:\/\/asanakit\.franzai\.com\/#\/i\/1\.[\w-]+$/);
      expect(link.length, id).toBeLessThan(LINK_BUDGET);
      const { document, text } = await opened(link);
      expect(document).toMatchObject({ kind: 'sheet', id });
      expect(await hashOf({ text })).toBe(await hashOf(source));
    }
  });

  it('brings back every bundled asana', async () => {
    const asanas = bundledAsanas();
    expect(asanas.length).toBeGreaterThan(100);
    for (const [id, source] of asanas) {
      const link = await linkOf(source);
      expect(link.length, id).toBeLessThan(2000);
      const { document, text } = await opened(link);
      expect(document).toMatchObject({ kind: 'pose', id });
      expect(document).not.toHaveProperty('extends');
      expect(await hashOf({ text })).toBe(await hashOf(source));
    }
  });

  it('is the same again when somebody passes it on', async () => {
    const link = await linkOf(await ownVariation());
    expect(await linkOf(await opened(link))).toBe(link);
  });

  it('can be the address of another home, and the part behind it alone', async () => {
    const packed = await packLink({ text: poseText('tree', 'Tree') }, 'http://localhost:5173/studio/');
    if ('fault' in packed) throw new Error(packed.fault.code);
    expect(packed.link).toMatch(/^http:\/\/localhost:5173\/studio\/#\/i\/1\./);
    expect((await opened(packed.link)).document.name).toBe('Tree');
    expect((await opened(new URL(packed.link).hash)).document.name).toBe('Tree');
  });
});

describe('the budget', () => {
  it('has room for every bundled asana in one sheet, with a note on every step', async () => {
    const link = await linkOf(sheetOfLongest(1000));
    expect(link.length).toBeLessThanOrEqual(LINK_BUDGET);
    const { document } = await opened(link);
    expect(document).toMatchObject({ kind: 'sheet' });
  });

  it('is said to be too small for many own asanas', async () => {
    expect((await linkOf(sheetOfOwn(10))).length).toBeLessThanOrEqual(LINK_BUDGET);
    expect(await packLink(sheetOfOwn(60), HOME)).toEqual({ fault: { code: 'too-long' } });
  });

  it('counts the whole link', async () => {
    const source = { text: poseText('tree', 'Tree') };
    const rest = LINK_BUDGET - (await linkOf(source)).length;
    expect(await packLink(source, `${HOME}${'a'.repeat(rest)}`)).toHaveProperty('link.length', LINK_BUDGET);
    expect(await packLink(source, `${HOME}${'a'.repeat(rest + 1)}`)).toEqual({ fault: { code: 'too-long' } });
  });

  it('makes no link that the reader would refuse for its size', async () => {
    const source = { text: `${poseText('tree', 'Tree')}description: ${'a'.repeat(60_000)}\n` };
    expect(await packLink(source, HOME)).toEqual({ fault: { code: 'too-long' } });
  });
});

describe('a link that cannot be opened', () => {
  it.each([
    ['of the app before, with a sheet', `${HOME}#/s/q1YqzE`],
    ['of the app before, with a pose', `${HOME}#/p/q1YqzE`],
    ['without a number for its form', `${HOME}#/i/q1YqzE`],
    ['with a form there never was', `${HOME}#/i/0.q1YqzE`],
    ['with a number that is written in another way', `${HOME}#/i/01.q1YqzE`],
    ['to another page', `${HOME}#/library`],
    ['without a #', 'https://example.com/i/1.q1YqzE'],
    ['that is no address', 'Namaste'],
    ['that is empty', ''],
  ])('is no link of this Studio: one %s', async (_, link) => {
    expect(await faultOf(link)).toEqual({ code: 'other-form' });
  });

  it('is from a newer Studio, by its form or by the format inside', async () => {
    expect(await faultOf(`${HOME}#/i/2.anything at all`)).toEqual({ code: 'newer' });
    expect(await faultOf(linkTo('asanakit: 4\nkind: figure\n'))).toEqual({ code: 'newer' });
  });

  it('has a document of an earlier format in it', async () => {
    expect(await faultOf(linkTo('asanakit: 2\nid: tree\n'))).toEqual({ code: 'earlier' });
  });

  it('was cut off, wherever that was', async () => {
    const link = await linkOf({ text: poseText('tree', 'Tree') });
    const start = link.indexOf('1.') + 2;
    for (let end = start; end < link.length; end += 1) expect(await faultOf(link.slice(0, end)), `${end}`).toEqual({ code: 'damaged' });
  });

  it('has one other character, wherever that is', async () => {
    const link = await linkOf({ text: poseText('tree', 'Tree') });
    for (let at = link.indexOf('1.') + 2; at < link.length; at += 1) {
      const changed = `${link.slice(0, at)}${link[at] === 'A' ? 'B' : 'A'}${link.slice(at + 1)}`;
      expect(await faultOf(changed), `${at}`).toEqual({ code: 'damaged' });
    }
  });

  it.each(['.', ')', '=', ' ', '%20', '\n', '+', 'AAAA', 'ä'])('has %j behind it', async (more) => {
    expect(await faultOf(`${await linkOf({ text: poseText('tree', 'Tree') })}${more}`)).toEqual({ code: 'damaged' });
  });

  it('has bits that say nothing in its last character', async () => {
    const texts = ['Tree', 'Trees', 'Treees', 'Treeees'].map((name) => deflateSync(poseText('tree', name)));
    const uneven = texts.find(({ length }) => length % 3 !== 0);
    if (uneven === undefined) throw new Error('no text of this length');
    const link = linkAround(uneven);
    const last = link.charCodeAt(link.length - 1);
    expect(Buffer.from(link.slice(0, -1).split('1.')[1] + String.fromCharCode(last + 1), 'base64url')).toEqual(uneven);
    expect(await faultOf(`${link.slice(0, -1)}${String.fromCharCode(last + 1)}`)).toEqual({ code: 'damaged' });
  });

  it('holds bytes that are no text', async () => {
    expect(await faultOf(linkAround(deflateSync(Uint8Array.of(0xff, 0xfe, 0x41))))).toEqual({ code: 'damaged' });
    expect(await faultOf(linkAround(Buffer.from('never packed')))).toEqual({ code: 'damaged' });
  });

  it('would unpack to far more than any sheet', async () => {
    // As much as fits: from 6,000 bytes to 5 MB.
    const bomb = linkTo('#'.repeat(5_000_000));
    expect(bomb.length).toBeLessThan(LINK_BUDGET);
    expect(await faultOf(bomb)).toEqual({ code: 'too-large' });
  });

  it('is longer than any link of this Studio, and is not even unpacked', async () => {
    expect(await faultOf(`${HOME}#/i/1.${'!'.repeat(LINK_BUDGET + 1)}`)).toEqual({ code: 'too-large' });
  });

  it('holds something that is no asana and no sheet', async () => {
    expect(await faultOf(linkTo('Namaste'))).toMatchObject({ code: 'format', problems: [{ code: 'no-map' }] });
    expect(await faultOf(linkTo('kind: pose\n'))).toMatchObject({ code: 'format', problems: [{ code: 'wrong-version' }] });
    expect(await faultOf(linkTo('asanakit: 3\nkind: collection\n'))).toMatchObject({ code: 'format', problems: [{ code: 'wrong-kind' }] });
    expect(await faultOf(linkTo(`${poseText('tree', 'Tree')}script: alert(1)\n`))).toMatchObject({ code: 'format', problems: [{ code: 'unknown-key' }] });
    expect(await faultOf(linkTo(`${poseText('tree', 'Tree')}x-a: ${'['.repeat(30_000)}`))).toMatchObject({ code: 'format', problems: [{ code: 'yaml-syntax' }] });
  });
});
