/** What goes along with a shared asana or sheet. It is read from the very text that travels, so it cannot say anything else. */
import { isPin, parseAuthoredSheet } from '@franzenzenhofer/asanakit-engine';
import { checkedDocument, type DocumentKind, type KeptDocument } from './documents.js';
import { bundledLibrary } from './library.js';
import { writeWork, type Source } from './work.js';

/** The fields that hold somebody's own words, at any level. What a thing is called is not among them: everybody expects that. */
export const TEXT_FIELDS = ['description', 'footer', 'label', 'cues', 'cautions', 'modifications', 'annotations', 'references', 'source'] as const;

export type TextField = (typeof TEXT_FIELDS)[number];

export interface Included {
  readonly kind: DocumentKind;
  readonly asanas: number;
  /** The names of the asanas of a sheet that the Library does not have as they are. Whose they are, nobody can tell. */
  readonly own: readonly string[];
  readonly notes: number;
  /** Everybody whose name is in it, as the author of it or of something it was made from. */
  readonly people: readonly string[];
  /** The names of all that it and its parts were made from, its own nearest parent first. */
  readonly parents: readonly string[];
  readonly texts: readonly TextField[];
}

type Entry = readonly [key: string, value: unknown];

const isTextField = (key: string): key is TextField => (TEXT_FIELDS as readonly string[]).includes(key);

/** Every key with its value, at every level. A text field is not looked into. */
const entriesIn = (value: unknown): readonly Entry[] => {
  if (Array.isArray(value)) return value.flatMap(entriesIn);
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]): Entry[] => [[key, item], ...(isTextField(key) ? [] : entriesIn(item))]);
};

const isFilled = (value: unknown): boolean => (typeof value === 'string' || Array.isArray(value)) && value.length > 0;

const once = <Item>(items: readonly Item[]): readonly Item[] => [...new Set(items)];

/** A link names the base of a variation by its id alone, and the reader sees its name. */
const baseName = (id: string): string => bundledLibrary().poses.get(id)?.name ?? id;

const namesOfParents = ([key, value]: Entry): readonly string[] => {
  if (key === 'extends') return [baseName((value as { readonly id: string }).id)];
  return key === 'derivedFrom' ? (value as readonly { readonly name: string }[]).map(({ name }) => name) : [];
};

const ownAsanas = (document: KeptDocument): readonly string[] =>
  (document.kind === 'sheet' ? document.poses.flatMap((entry) => (isPin(entry) ? [] : [entry.name])) : []);

/** What the document says about itself comes first, then what its parts say. */
const entriesOf = (document: KeptDocument): readonly Entry[] => entriesIn({ by: undefined, derivedFrom: [], ...document });

/**
 * For the text of a link and, where there is one, that of the file. Both say the same, but for two things that no hash counts:
 * who made an asana and what it was made from. The link may name an asana by its hash alone, and the file has it whole. Of
 * everything else the file would count what the Library says about its asanas among the words of the sender.
 */
export const includedIn = (text: string, fileText = text): Included => {
  const document = checkedDocument(text);
  const entries = entriesOf(document);
  const history = [...entries, ...entriesOf(checkedDocument(fileText))];
  const filled = entries.filter(([, value]) => isFilled(value));
  return {
    kind: document.kind,
    asanas: document.kind === 'sheet' ? document.poses.length : 1,
    own: ownAsanas(document),
    notes: filled.filter(([key]) => key === 'note').length,
    people: once(history.flatMap(([key, value]) => (key === 'by' && isFilled(value) ? [value as string] : []))),
    parents: once(history.flatMap(namesOfParents)),
    texts: TEXT_FIELDS.filter((field) => filled.some(([key]) => key === field)),
  };
};

/** The same sheet, and no step says anything of its own any more. */
export const withoutNotes = (sheet: Source): Source => {
  const document = parseAuthoredSheet(sheet.text);
  const sections = document.sections?.map((section) => ({ ...section, steps: section.steps.map(({ note: _note, ...step }) => step) }));
  return { ...sheet, text: writeWork({ ...document, ...(sections === undefined ? {} : { sections }) }) };
};
