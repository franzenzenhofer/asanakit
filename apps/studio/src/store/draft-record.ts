/** A change of one asana that nobody has saved. No sheet and no asana of the teacher knows of it. */
import { baseField, readDocument, type ContentHash } from '../engine/documents.js';
import type { StepPlace } from '../engine/step-edits.js';
import type { Source } from '../engine/work.js';
import type { ObjectRef } from './record.js';

/** What was opened to be changed. */
export interface DraftSource {
  /** Of the asana. */
  readonly id: string;
  /** In exactly this version. */
  readonly hash: ContentHash;
  /** The step it was opened from, if it was. */
  readonly at?: { readonly sheet: string; readonly place: StepPlace };
}

/** What somebody typed for the asana and what is none yet. */
export interface TypedText {
  readonly text: string;
  /** The text of the asana when this was typed. */
  readonly beside: string;
}

export interface AsanaDraft {
  /** Made from the source by `draftIdOf`, so that one source has one draft at most. */
  readonly id: string;
  readonly source: DraftSource;
  /** The name of the asana as it is now, for a list. */
  readonly name: string;
  /** The asana before the first change, under the id that it is saved with. Going back to this ends the draft. */
  readonly start: Source;
  /** The asana as it is now. */
  readonly now: Source;
  readonly typed?: TypedText;
  /** A point in time as `2026-12-25T18:30:00.000Z`. */
  readonly changedAt: string;
}

/** `was` is the draft as the caller read it. If the store has another one by now, the change is refused. */
export type DraftChange =
  | { readonly do: 'keep-draft'; readonly was: AsanaDraft | undefined; readonly draft: AsanaDraft }
  | { readonly do: 'end-draft'; readonly was: AsanaDraft };

export const isDraftChange = (change: { readonly do: string }): change is DraftChange => change.do === 'keep-draft' || change.do === 'end-draft';

/**
 * The version is not part of it: when the original gets a newer drawing, its page still finds what was begun. No id of a document
 * has a dot or an `@` in it, so two sources never share one.
 */
export const draftIdOf = ({ id, at }: Pick<DraftSource, 'id' | 'at'>): string =>
  (at === undefined ? id : `${id}@${at.sheet}.${at.place.section}.${at.place.step}`);

/** How a fault of the store names a draft. */
export const draftRef = ({ id, name }: Pick<AsanaDraft, 'id' | 'name'>): ObjectRef => ({ kind: 'draft', id, name });

const HASH = /^sha256:[0-9a-f]{64}$/;

const fieldsOf = (value: unknown): Readonly<Record<string, unknown>> => Object(value) as Readonly<Record<string, unknown>>;

const isText = (value: unknown): value is string => typeof value === 'string';

const isIndex = (value: unknown): boolean => Number.isInteger(value) && Number(value) >= 0;

const isPlace = (value: unknown): boolean => {
  const { sheet, place } = fieldsOf(value);
  const { section, step } = fieldsOf(place);
  return isText(sheet) && isIndex(section) && isIndex(step);
};

const isSource = (value: unknown): value is DraftSource => {
  const { id, hash, at } = fieldsOf(value);
  return isText(id) && isText(hash) && HASH.test(hash) && (at === undefined || isPlace(at));
};

/** An asana, with the one that it says the difference from and with none that it does not need. */
const isAsana = (value: unknown): value is Source => {
  const { text, base } = fieldsOf(value);
  if (!isText(text) || !(base === undefined || isText(base))) return false;
  const reading = readDocument(text);
  return 'document' in reading && reading.document.kind === 'pose' && (base !== undefined) === (baseField(reading.document) === 'base');
};

const isTyped = (value: unknown): boolean => {
  const { text, beside } = fieldsOf(value);
  return value === undefined || (isText(text) && isText(beside));
};

const isTime = (value: unknown): boolean => isText(value) && !Number.isNaN(Date.parse(value));

/** Whether this, from the store or from a backup, is a draft that this Studio can open. */
export const isDraft = (value: unknown): value is AsanaDraft => {
  const { id, source, name, start, now, typed, changedAt } = fieldsOf(value);
  return isSource(source) && id === draftIdOf(source) && isText(name) && isAsana(start) && isAsana(now) && isTyped(typed) && isTime(changedAt);
};
