import { contentHash, parseAuthoredSheet, parseSheet } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { bundledAsanas, bundledSheets, ownVariation, sheetOfOwn } from '../../tests/shared-documents.js';
import { checkedDocument } from './documents.js';
import { fileText } from './link-text.js';
import { readWork, type Source } from './work.js';

const textOf = async (source: Source): Promise<string> => {
  const file = await fileText(source);
  if ('fault' in file) throw new Error(file.fault.code);
  return file.text;
};

const hashOf = async (source: Source): Promise<string> => {
  const { kind } = checkedDocument(source.text);
  return contentHash((await readWork(kind, source)).document);
};

describe('the text of a file', () => {
  it('is the same sheet, and every asana is in it whole, so it is drawn without any library', async () => {
    for (const [id, source] of [...await bundledSheets(), ['own', sheetOfOwn(5)] as const]) {
      const text = await textOf(source);
      expect(await contentHash(parseSheet(text)), id).toBe(await hashOf(source));
    }
  });

  it('is the same asana, and a variation needs no other file', async () => {
    for (const [id, source] of [...bundledAsanas(), ['low-mountain', await ownVariation()] as const]) {
      const text = await textOf(source);
      expect(text, id).not.toMatch(/^extends:/m);
      expect(await hashOf({ text }), id).toBe(await hashOf(source));
    }
  });

  it('is not made when a drawing is not on this device', async () => {
    const sheet = (await bundledSheets())[0]?.[1];
    if (sheet === undefined) throw new Error('the library has no sheet');
    const [pin] = parseAuthoredSheet(sheet.text).poses ?? [];
    if (pin === undefined || !('hash' in pin)) throw new Error('the sheet has no pin');
    const old = sheet.text.replace(pin.hash ?? '', `sha256:${'0'.repeat(64)}`);
    expect(await fileText({ text: old })).toEqual({ fault: { code: 'drawing-missing', count: 1 } });
  });

  it('takes no mistake of the Studio for a missing drawing', async () => {
    const { text } = await ownVariation();
    await expect(fileText({ text })).rejects.toThrow('needs the text of its base');
  });
});
