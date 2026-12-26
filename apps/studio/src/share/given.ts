/** What a teacher hands over on the page Import: a file, or something from the clipboard. */
import { readSeveral, type SeveralDocuments } from '../engine/received-file.js';
import { documentFault, readLink, type LinkFault } from './codec.js';

/** In bytes. A backup of 150 asanas and 50 sheets has half of it, and a larger text would keep the page busy for a long time. */
export const LARGEST_FILE = 3_000_000;

/** `no-document`: a photo, a sentence, anything that never was an asana or a sheet. */
export type FileFault = { readonly code: 'file-too-large' | 'file-unreadable' | 'no-document' };

/** `address` is the part of a link from its `#` on, for a page that has it in its own address. A `text` is one document. */
export type Given =
  | { readonly address: string }
  | { readonly text: string }
  | { readonly several: SeveralDocuments }
  | { readonly fault: LinkFault | FileFault };

const textGiven = async (text: string): Promise<Given> => {
  if (text.length > LARGEST_FILE) return { fault: { code: 'file-too-large' } };
  if (!text.includes('asanakit')) return { fault: { code: 'no-document' } };
  const file = await readSeveral(text);
  if (file === 'one-document') return { text };
  return 'fault' in file ? { fault: documentFault(file.fault) } : { several: file };
};

const LINK_IN_MESSAGE = /https?:\/\/\S+#\/i\/\S+/;

/** A document can name a link of its own, so its first word counts before any link in it. */
const linkIn = (pasted: string): string | undefined => {
  if (/^["']?asanakit["']?\s*:/m.test(pasted)) return undefined;
  if (/^[^\s{]+$/.test(pasted)) return pasted;
  return LINK_IN_MESSAGE.exec(pasted)?.[0];
};

/** A link alone, a message around a link, or the text of a sheet or an asana. */
export const readPasted = async (pasted: string): Promise<Given> => {
  const text = pasted.trim();
  const link = linkIn(text);
  if (link === undefined) return textGiven(text);
  const reading = await readLink(link);
  return 'fault' in reading ? reading : { address: link.slice(link.indexOf('#')) };
};

/** By its content alone, because a file may have lost its ending on the way. */
export const readFile = async (file: Pick<Blob, 'size' | 'text'>): Promise<Given> => {
  if (file.size > LARGEST_FILE) return { fault: { code: 'file-too-large' } };
  try {
    return await textGiven(await file.text());
  } catch {
    return { fault: { code: 'file-unreadable' } };
  }
};
