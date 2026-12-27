import { describe, expect, it } from 'vitest';
import { poseText } from '../../tests/store-documents.js';
import { LARGEST_FILE } from '../engine/received-file.js';
import { packLink, readText } from './codec.js';
import { readFile, readPasted } from './given.js';

const TREE = poseText('tree', 'Tree');
const packed = await packLink({ text: TREE }, 'https://example.org/');
if (!('link' in packed)) throw new Error('no link');
const { link } = packed;
const address = link.slice(link.indexOf('#'));

describe('something pasted', () => {
  it.each([
    ['a link', link],
    ['a link with blanks around it', `  \n${link}\n `],
    ['only the end of a link', address],
    ['a message that begins like a document', `asanakit Studio, for Tuesday: ${link} See you!`],
    ['a message around a link', `Here is our practice for Tuesday:\n${link} See you!`],
  ])('is %s', async (_, pasted) => {
    expect(await readPasted(pasted)).toEqual({ address });
  });

  it('is the text of an asana, also when that names a link', async () => {
    expect(await readPasted(TREE)).toEqual({ text: TREE.trim() });
    const text = `${TREE}source: ${link}`;
    expect(await readPasted(text)).toEqual({ text });
    expect(await readPasted('{"asanakit":3,"kind":"pose","id":"tree","name":"Tree"}')).toMatchObject({ text: expect.stringContaining('tree') as string });
  });

  it.each([
    ['in braces', `{asanakit: 3, kind: pose, id: second, name: Second, description: "See ${link} for comparison"}`],
    ['as JSON without a blank', JSON.stringify({ asanakit: 3, kind: 'pose', id: 'second', name: 'Second', source: link })],
  ])('is the text of an asana %s, whatever link that names', async (_, text) => {
    expect(await readPasted(text)).toEqual({ text });
    expect(await readFile(new Blob([text]))).toEqual({ text });
  });

  it('is a document with a mistake, and not the link in it', async () => {
    const text = `{asanakit: 3, kind: pose, id: second, description: "See ${link} for`;
    expect(await readPasted(text)).toMatchObject({ fault: { code: 'format' } });
    expect(await readPasted(`Hi Anna\n${TREE}source: ${link}`)).toMatchObject({ fault: { code: 'format' } });
  });

  it.each([
    ['a link that was cut', link.slice(0, -9), 'damaged'],
    ['a link to somewhere else', 'https://example.org/yoga', 'other-form'],
    ['a link of the form before', 'https://example.org/#/s/abc', 'other-form'],
    ['a sentence', 'See you on Tuesday', 'no-document'],
    ['a document with a mistake', `${TREE}legs: 2`, 'format'],
    ['an earlier document', 'asanakit: 2\nid: tree', 'earlier'],
    ['a newer document', 'asanakit: 4\nid: tree', 'newer'],
    ['far too much', ' x'.repeat(LARGEST_FILE), 'file-too-large'],
  ])('says what is wrong with %s', async (_, pasted, code) => {
    expect(await readPasted(pasted)).toMatchObject({ fault: { code } });
  });
});

describe('a file', () => {
  it('is known by its content', async () => {
    expect(await readFile(new Blob([TREE]))).toEqual({ text: TREE });
    expect(await readFile(new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0])]))).toEqual({ fault: { code: 'no-document' } });
  });

  it('is not opened with a wrong letter in it', async () => {
    const latin1 = Uint8Array.from(Buffer.from(TREE.replace(/^name: .+$/m, 'name: Bäum'), 'latin1'));
    expect(await readFile(new Blob([latin1]))).toEqual({ fault: { code: 'file-letters' } });
    expect(await readFile(new Blob([TREE.replace(/^name: .+$/m, 'name: Bäum')]))).toMatchObject({ text: expect.stringContaining('Bäum') as string });
  });

  it('may begin with the mark that some editors write', async () => {
    const given = await readFile(new Blob([`\uFEFF${TREE}`]));
    if (!('text' in given)) throw new Error('it was not read');
    expect(readText(given.text)).not.toHaveProperty('fault');
  });

  it('may have several documents', async () => {
    const text = `${TREE}---\n${poseText('palm', 'Palm')}`;
    expect(await readFile(new Blob([text]))).toMatchObject({ several: { documents: [{ id: 'tree' }, { id: 'palm' }] } });
    expect(await readPasted(text)).toMatchObject({ several: { problems: [] } });
    expect(await readFile(new Blob([`${text}---\nasanakit: 2\nid: boat\n`]))).toEqual({ fault: { code: 'earlier' } });
  });

  it('that is too large is not even read', async () => {
    const file = { size: LARGEST_FILE + 1, arrayBuffer: () => Promise.reject(new Error('it was read')) };
    expect(await readFile(file)).toEqual({ fault: { code: 'file-too-large' } });
  });

  it('may have gone since it was chosen', async () => {
    expect(await readFile({ size: 1, arrayBuffer: () => Promise.reject(new DOMException('gone', 'NotFoundError')) })).toEqual({ fault: { code: 'file-unreadable' } });
  });
});
