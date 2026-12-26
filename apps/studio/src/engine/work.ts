import {
  applyVariation, blankSheet, contentHash, extractVariation, fork, forkVariation, isVariation, parseAnyPose, parseAuthoredPose, parseAuthoredSheet,
  serializeDocument, serializePose, serializeSheet, type CollectionSpecInput, type ContentHash, type PoseEntryInput, type PoseSpecInput, type SheetSpecInput, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import { checkedCollection, type DocumentKind } from './documents.js';
import { withWholeVariations, type FindText } from './identity.js';

/** What an editor changes, with every default, as the figure is drawn from it. */
export { completePose } from '@franzenzenhofer/asanakit-engine';

/** What one asana lends to another. */
export { borrowRegion, type BodyRegion } from '@franzenzenhofer/asanakit-engine';

/**
 * What an editor changes, as its author wrote it, without defaults. An asana is always whole here, also when it is stored
 * as a variation: what differs from the base is worked out when it is written.
 */
export interface WorkingDocuments {
  readonly pose: PoseSpecInput;
  readonly sheet: SheetSpecInput;
  readonly collection: CollectionSpecInput;
}

/** The asana a variation is made from, in exactly the version that counts. */
export interface Base {
  readonly text: string;
  readonly pose: PoseSpecInput;
  readonly hash: ContentHash;
  /** How the variation names it, with what other programs wrote there. */
  readonly named: VariationSpec['extends'];
}

/**
 * The text of an asana or a sheet, with the texts of the asanas that it says only the difference from: `base` for a
 * variation, `bases` for a sheet with variations in it. A stored object is one, too, and an earlier version.
 */
export interface Source {
  readonly text: string;
  readonly base?: string;
  readonly bases?: readonly string[];
}

/** A document that is open, with the text that says it. */
export interface Work<Kind extends DocumentKind = DocumentKind> {
  readonly document: WorkingDocuments[Kind];
  readonly text: string;
  /** Only of a variation. */
  readonly base?: Base;
  /** Only of a sheet with variations in it. */
  readonly bases?: readonly string[];
}

/** What the store needs of it. */
export const sourceOf = ({ text, base, bases }: Work): Source =>
  ({ text, ...(base === undefined ? {} : { base: base.text }), ...(bases === undefined ? {} : { bases }) });

const baseOf = async (text: string): Promise<Base> => {
  const pose = parseAuthoredPose(text);
  const hash = await contentHash(pose);
  return { text, pose, hash, named: { id: pose.id, hash } };
};

const variationIn = (pose: PoseSpecInput, base: Base): VariationSpec =>
  ({ ...extractVariation(base.pose, pose), extends: base.named });

/** An asana as a sheet carries it: what is different from the base, or all of it when there is none. */
export const entryOf = (pose: PoseSpecInput, base?: Base): PoseEntryInput => (base === undefined ? pose : variationIn(pose, base));

export const writeWork = (document: WorkingDocuments[DocumentKind], base?: Base): string => {
  if (document.kind === 'sheet') return serializeSheet(document);
  if (document.kind === 'collection') return serializeDocument(document);
  return serializePose(base === undefined ? document : variationIn(document, base));
};

const written = <Kind extends DocumentKind>(document: WorkingDocuments[Kind], base?: Base): Work<Kind> =>
  ({ document, text: writeWork(document, base), ...(base === undefined ? {} : { base }) });

const readSheet = ({ text, bases }: Source): Work<'sheet'> =>
  ({ document: parseAuthoredSheet(text), text, ...(bases === undefined ? {} : { bases }) });

const readPose = async ({ text, base: baseText }: Source): Promise<Work<'pose'>> => {
  const pose = parseAnyPose(text);
  if (!isVariation(pose)) return { document: parseAuthoredPose(text), text };
  if (baseText === undefined) throw new Error(`the variation "${pose.id}" needs the text of its base "${pose.extends.id}"`);
  const found = await baseOf(baseText);
  const base = { ...found, named: { ...pose.extends, ...found.named } };
  return { document: applyVariation(base.pose, pose), text, base };
};

/** The defaults of a collection are empty lists, and no text of one says them. */
const readCollection = ({ text }: Source): Work<'collection'> => {
  return { document: checkedCollection(text), text };
};

/** Opens a text that was checked before, by the store or by the library. Any other one is a mistake of the program. */
export const readWork = async <Kind extends DocumentKind>(kind: Kind, source: Source): Promise<Work<Kind>> => {
  if (kind === 'collection') return readCollection(source) as Work<Kind>;
  return (kind === 'pose' ? await readPose(source) : readSheet(source)) as Work<Kind>;
};

/** What a copy is called. The id is for ever, the name until somebody changes it. */
export interface Label {
  readonly id: string;
  readonly name: string;
}

/** A sheet with one section and no steps. It names the style itself, so it prints the same for everybody who gets it. */
export const emptySheet = (head: Label & Required<Pick<SheetSpecInput, 'print' | 'startSide'>>): Work<'sheet'> =>
  written<'sheet'>({ ...blankSheet(), ...head });

/** A collection with nothing in it. */
export const emptyCollection = (label: Label): Work<'collection'> => written<'collection'>({ asanakit: blankSheet().asanakit, kind: 'collection', ...label });

/** The trail names the parent by its hash, and that needs the variations whole. In the copy they stay what they were. */
const forkSheet = async (sheet: SheetSpecInput, bases: readonly string[], { id, name }: Label): Promise<Work<'sheet'>> => {
  const whole = await withWholeVariations(sheet, bases.map((text): FindText => () => Promise.resolve(text)));
  if ('fault' in whole) throw new Error(`the sheet "${sheet.id}" cannot be copied: ${whole.fault.code}`);
  const copy = written<'sheet'>({ ...await fork(whole.sheet, id), name, poses: sheet.poses });
  return bases.length === 0 ? copy : { ...copy, bases };
};

/** A copy with an id of its own that names its parent and stays what it was: a variation of the same base, a whole asana, a sheet or a collection. */
export const forkWork = async <Kind extends DocumentKind>({ document, base, bases = [] }: Work<Kind>, label: Label): Promise<Work<Kind>> => {
  if (document.kind === 'sheet') return await forkSheet(document, bases, label) as Work<Kind>;
  const { id, name } = label;
  if (base === undefined || document.kind === 'collection') return written<Kind>({ ...await fork(document, id), name });
  const copy = applyVariation(base.pose, await forkVariation(variationIn(document, base), id, base.pose));
  return written<Kind>({ ...copy, name } as WorkingDocuments[Kind], base);
};

/** A new variation of a whole asana. The trail is left out when it would only name the base again. */
export const variationOf = async ({ document, text }: Work<'pose'>, { id, name }: Label): Promise<Work<'pose'>> => {
  const { derivedFrom = [], ...copy } = { ...await fork(document, id), name };
  return written<'pose'>(derivedFrom.length > 1 ? { ...copy, derivedFrom } : copy, await baseOf(text));
};
