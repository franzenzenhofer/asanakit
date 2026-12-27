/** What a teacher hands over on the page Import: a file, or something from the clipboard. */
import { isDocumentText, textOfFile } from '../engine/documents.js';
import { LARGEST_FILE, readSeveral, type SeveralDocuments } from '../engine/received-file.js';
import { documentFault, readLink, type LinkFault } from './codec.js';

/** `no-document`: a photo, a sentence, anything that never was an asana or a sheet. `file-letters`: one, but not in UTF-8. */
export type FileFault = { readonly code: 'file-too-large' | 'file-unreadable' | 'file-letters' | 'no-document' };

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

/** A document can name a link of its own, and then it is the document that somebody means. */
const linkIn = (pasted: string): string | undefined => {
  const link = /^[^\s{]+$/.test(pasted) ? pasted : LINK_IN_MESSAGE.exec(pasted)?.[0];
  return link === undefined || isDocumentText(pasted) ? undefined : link;
};

/** A link alone, a message around a link, or the text of a sheet or an asana. */
export const readPasted = async (pasted: string): Promise<Given> => {
  const text = pasted.trim();
  const link = text.length > LARGEST_FILE ? undefined : linkIn(text);
  if (link === undefined) return textGiven(text);
  const reading = await readLink(link);
  return 'fault' in reading ? reading : { address: link.slice(link.indexOf('#')) };
};

/** A browser puts a sign for every letter it cannot read, and the asana would have another name then. So such a file is not opened. */
const lettersFault = (bytes: Uint8Array): Given =>
  ({ fault: { code: isDocumentText(new TextDecoder().decode(bytes)) ? 'file-letters' : 'no-document' } });

const textIn = (bytes: Uint8Array): string | undefined => {
  try {
    return textOfFile(bytes, 'file');
  } catch {
    return undefined;
  }
};

/** By its content alone, because a file may have lost its ending on the way. */
export const readFile = async (file: Pick<Blob, 'size' | 'arrayBuffer'>): Promise<Given> => {
  if (file.size > LARGEST_FILE) return { fault: { code: 'file-too-large' } };
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = textIn(bytes);
    return text === undefined ? lettersFault(bytes) : await textGiven(text);
  } catch {
    return { fault: { code: 'file-unreadable' } };
  }
};
