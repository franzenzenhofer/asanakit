import { readDocument, type DocumentFault, type KeptDocument } from '../engine/documents.js';
import { linkText } from '../engine/link-text.js';
import type { Source } from '../engine/work.js';
import { formatRoute, parseRoute } from '../router.js';
import { pack, unpack, type UnpackFault } from './pack.js';

/*
 * The one form of a link: `<home>#/i/1.<data>`. The data is the text of an asana or a sheet, packed. It stands behind the
 * `#`, so no server ever gets it. The number counts the forms of links, not the versions of the format.
 */

const FORM = 1;

/** How many characters a whole link may have. Longer ones do not survive every messenger, and there is the file for them. */
export const LINK_BUDGET = 8_000;

/** The same for the data of a link that is opened. It must never be less than any budget was, or links that were sent stop working. */
const LONGEST_DATA = 8_000;

/** In bytes. A sheet that uses the whole budget has less than 30,000. The worst text of this size is refused in less than a second. */
const LONGEST_TEXT = 40_000;

/** The answer for everything that does not fit into a link: a file has room for it. */
export type PackedLink = { readonly link: string } | { readonly fault: { readonly code: 'too-long' } };

export type LinkFault =
  /** No link of this Studio: another address, or a form that is not read any more. */
  | { readonly code: 'other-form' }
  /** Made with a newer Studio than this one, or with an earlier one whose documents are not read any more. */
  | { readonly code: 'newer' | 'earlier' }
  /** `damaged`: a part is missing or was changed on the way. `too-large`: more than any link of ours holds. */
  | { readonly code: UnpackFault }
  /** It came as it was sent, and is no asana or sheet that anybody could open. */
  | DocumentFault;

/** The text is a `Source` that a session can open. What the document names by a hash still has to be found. */
export type LinkReading = { readonly text: string; readonly document: KeptDocument } | { readonly fault: LinkFault };

/** The link to something the store or the library has. `home` is the address of the Studio without its hash. */
export const packLink = async (source: Source, home: string): Promise<PackedLink> => {
  const text = await linkText(source);
  if (new Blob([text]).size > LONGEST_TEXT) return { fault: { code: 'too-long' } };
  const link = `${home}${formatRoute({ page: 'receive', data: `${FORM}.${await pack(text)}` })}`;
  return link.length > LINK_BUDGET ? { fault: { code: 'too-long' } } : { link };
};

/** The packed part of a link in our form. */
const dataIn = (link: string): { readonly data: string } | { readonly fault: LinkFault } => {
  const route = parseRoute(link.slice(Math.max(0, link.indexOf('#'))));
  const [, form, data] = (route.page === 'receive' ? /^([1-9]\d*)\.(.*)$/s.exec(route.data) : undefined) ?? [];
  if (form === undefined || data === undefined) return { fault: { code: 'other-form' } };
  return Number(form) > FORM ? { fault: { code: 'newer' } } : { data };
};

/** The number of another version is all there is to say about a document: nobody knows what else is right in it. */
export const documentFault = (fault: DocumentFault): LinkFault => {
  const [problem] = fault.problems;
  if (problem?.code !== 'wrong-version' || typeof problem.received !== 'number') return fault;
  return { code: problem.received > problem.allowed ? 'newer' : 'earlier' };
};

/** What a text says that came without a link, such as from a file. */
export const readText = (text: string): LinkReading => {
  const reading = readDocument(text);
  return 'fault' in reading ? { fault: documentFault(reading.fault) } : { text, document: reading.document };
};

/**
 * What a link says: a whole one, or the part from its `#` on. Nothing is fetched, stored or repaired. Whoever draws it
 * asks for the asanas it names, some of them perhaps in a version that only the site has.
 */
export const readLink = async (link: string): Promise<LinkReading> => {
  const found = dataIn(link);
  if ('fault' in found) return found;
  if (found.data.length > LONGEST_DATA) return { fault: { code: 'too-large' } };
  const unpacked = await unpack(found.data, LONGEST_TEXT);
  if ('fault' in unpacked) return { fault: { code: unpacked.fault } };
  return readText(unpacked.text);
};
