/** Something that came from somebody else and is not stored: what it is, and whether it can be shown and kept. */
import { completePose, contentHash, parseSheet, type ContentHash, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { checkedDocument, type DrawnDocument, type KeptDocument } from './documents.js';
import { identify, type BaseFault, type FindText, type PinFault } from './identity.js';
import { libraryText } from './library-text.js';
import { librarySheet, bundledLibrary, type HashedPose } from './library.js';
import { siteVersions, type Versions } from './versions.js';
import { readWork, type Source } from './work.js';

export interface Received {
  /** With the bases of its variations, so it can be stored or copied as it is. */
  readonly source: Source;
  readonly hash: ContentHash;
}

/** `not-loaded`: the drawings of these asanas could not be fetched, and without them nobody can say what it shows. */
export type ReceiveFault = BaseFault | PinFault | { readonly code: 'not-loaded'; readonly names: readonly string[] };

const asSheet = (document: DrawnDocument): SheetSpecInput => {
  if (document.kind === 'sheet') return document;
  const { asanakit, id, name } = document;
  return { asanakit, kind: 'sheet', id, name, poses: [document] };
};

const nameOf = (id: string): string => bundledLibrary().poses.get(id)?.name ?? id;

/** Only what the text itself says, what came `alongside` in the same file, or the Library has counts. An asana of the teacher that has the same id is another one, so the store is not asked. */
export const receive = async (
  text: string, versions: Versions = siteVersions, alongside: readonly FindText[] = [],
): Promise<Received | { readonly fault: ReceiveFault }> => {
  const document = checkedDocument(text);
  // It names by a hash what it means, and whether that is here is asked where it is shown.
  if (document.kind === 'collection') return { source: { text }, hash: await contentHash(document) };
  const look = (): ReturnType<typeof identify> => identify(document, [...alongside, ...versions.places(), libraryText]);
  let identity = await look();
  if ('fault' in identity) {
    const notLoaded = await versions.bring(asSheet(document));
    identity = await look();
    if ('fault' in identity) return { fault: notLoaded.length > 0 ? { code: 'not-loaded', names: notLoaded.map(({ id }) => nameOf(id)) } : identity.fault };
  }
  const { hash, ...bases } = identity;
  return { source: { text, ...bases }, hash };
};

/** A received asana, whole, to be drawn. */
export const receivedPose = async ({ source, hash }: Received): Promise<HashedPose> =>
  ({ pose: completePose((await readWork('pose', source)).document), hash });

/** The content that the Library has under the id of this document. */
export const libraryHash = async ({ kind, id }: Pick<KeptDocument, 'kind' | 'id'>): Promise<ContentHash | undefined> => {
  if (kind === 'pose') {
    const pose = bundledLibrary().poses.get(id);
    return pose && contentHash(pose);
  }
  const sheet = kind === 'sheet' ? librarySheet(id) : undefined;
  return sheet && contentHash(parseSheet(sheet.text));
};
