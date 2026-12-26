import { checkedDocument } from '../engine/documents.js';
import { includedIn, withoutNotes, type Included } from '../engine/included.js';
import { fileText, linkText, type FileText } from '../engine/link-text.js';
import type { Source } from '../engine/work.js';
import { packLink, type PackedLink } from './codec.js';

export interface NamedFile {
  readonly name: string;
  readonly text: string;
}

/** An asana or a sheet, ready to be handed over in both ways, and what goes along. */
export interface Parcel {
  readonly included: Included;
  readonly link: PackedLink;
  readonly file: NamedFile | Extract<FileText, { readonly fault: unknown }>;
}

/** Both are made at once: a browser opens its share dialog only right after a tap, and nobody waits after a change of mind. */
export interface Parcels {
  readonly whole: Parcel;
  /** Only when there are notes. */
  readonly withoutNotes?: Parcel;
}

const pack = async (source: Source, home: string): Promise<Parcel> => {
  const { id, kind } = checkedDocument(source.text);
  const file = await fileText(source);
  return {
    included: includedIn(await linkText(source), 'text' in file ? file.text : undefined),
    link: await packLink(source, home),
    file: 'text' in file ? { name: `${id}.${kind}.yaml`, text: file.text } : file,
  };
};

/** For something the store or the library has. `home` is the address of the Studio without its hash. */
export const prepare = async (source: Source, home: string): Promise<Parcels> => {
  const whole = await pack(source, home);
  return whole.included.notes === 0 ? { whole } : { whole, withoutNotes: await pack(withoutNotes(source), home) };
};
