import type { z } from 'zod';
import type { BackupSpec, CollectionSpec } from './collection.js';
import { DOCUMENT_KINDS, SCHEMAS, type DocumentKind } from './document-kinds.js';
import { FormatError, problemOf } from './errors.js';
import type { Fault } from './problem.js';
import { fieldsIn, inOrder, readLines, withoutLines, type Locate, type ReadText } from './read-text.js';
import { rounded } from './rounded.js';
import {
  embeddedPoseSchema, figureSchema, poseSchema, type EmbeddedPoseInput, type FigureSpec, type PoseSpec, type PoseSpecInput,
} from './schema.js';
import { mismatch, schemaFaults } from './schema-problems.js';
import { sheetSchema, type SheetSpec, type SheetSpecInput } from './sheet.js';
import { isVariation, variationSchema, type AnyPose, type VariationSpec } from './variation.js';
import { writtenForm } from './written-form.js';

/** A document of any kind. Its `kind` says which one it is; a pose is whole or a variation. */
export type AnyDocument = AnyPose | SheetSpec | CollectionSpec | BackupSpec;

/** The documents of these kinds. */
export type DocumentOf<Kind extends DocumentKind> = Extract<AnyDocument, { readonly kind: Kind }>;

const check = <T>(schema: z.ZodType<T>, raw: unknown, file: string, locate: Locate): T => {
  const result = schema.safeParse(raw);
  if (result.success) return rounded(result.data);
  const faults = schemaFaults(schema, raw, result.error.issues);
  throw new FormatError(file, inOrder(faults.map((fault) => problemOf(fault, locate(fault.path)))));
};

const kindFault = (received: unknown, wanted: readonly DocumentKind[]): Fault => {
  const known = DOCUMENT_KINDS.find((kind) => kind === received);
  return known === undefined ? mismatch(received, { what: 'words', words: DOCUMENT_KINDS }) : { code: 'wrong-kind', received: known, wanted };
};

/** The fields of a document of one of these kinds, with nothing in it checked but that. */
const ofKind = <Kind extends DocumentKind>(wanted: readonly Kind[], { fields, locate }: ReadText, name: string): Kind => {
  const kind = wanted.find((candidate) => candidate === fields['kind']);
  if (kind === undefined) throw new FormatError(name, [problemOf(kindFault(fields['kind'], wanted), locate(['kind']))]);
  return kind;
};

/** A variation keeps the form its author gave it: a default filled in here would override the base. */
const checkVariation = ({ fields, locate }: ReadText, name: string): VariationSpec =>
  writtenForm(variationSchema, check(variationSchema, fields, name, locate)) as VariationSpec;

/**
 * The one way from a text that was read to a document: its kind, then everything else, and there all problems at once,
 * because whoever mends a file wants the whole list.
 */
export const documentIn = <Kind extends DocumentKind>(read: ReadText, name: string, wanted: readonly Kind[]): DocumentOf<Kind> => {
  const kind = ofKind(wanted, read, name);
  const document: AnyDocument = kind === 'pose' && isVariation(read.fields)
    ? checkVariation(read, name)
    : check<AnyDocument>(SCHEMAS[kind], read.fields, name, read.locate);
  // The schema of a kind lets no other kind pass; the compiler cannot follow that through the table.
  return document as DocumentOf<Kind>;
};

/**
 * A document of any kind, or of one of the kinds that are wanted. The error lists what is wrong with the text, under the
 * name given here.
 */
export const parseDocument = <Kind extends DocumentKind = DocumentKind>(
  text: string, name: string, wanted: readonly Kind[] = DOCUMENT_KINDS as readonly Kind[],
): DocumentOf<Kind> => documentIn(fieldsIn(readLines(text), name), name, wanted);

/** A pose as its file says it: whole, or a variation that still has to be put together with its base. */
export const parseAnyPose = (text: string, file = '<inline>'): AnyPose => parseDocument(text, file, ['pose']);

/** A whole pose. A variation is refused: without its base nobody knows the figure. */
export const parsePose = (text: string, file = '<inline>'): PoseSpec => {
  const read = fieldsIn(readLines(text), file);
  ofKind(['pose'], read, file);
  if (isVariation(read.fields)) throw new FormatError(file, [problemOf({ code: 'base-needed' }, read.locate(['extends']))]);
  return check(poseSchema, read.fields, file, read.locate);
};

export const parseSheet = (text: string, file = '<inline>'): SheetSpec => parseDocument(text, file, ['sheet']);

/**
 * The document as its author would write it: checked like any other, but without the
 * defaults filled in. An editor works on this one, so that what it stores and shows as
 * set is only what somebody has set.
 */
export const parseAuthoredPose = (text: string, file = '<inline>'): PoseSpecInput =>
  writtenForm(poseSchema, parsePose(text, file)) as PoseSpecInput;

export const parseAuthoredSheet = (text: string, file = '<inline>'): SheetSpecInput =>
  writtenForm(sheetSchema, parseSheet(text, file)) as SheetSpecInput;

/**
 * The other way round: a document as its author wrote it, checked and with every default
 * filled in. That is the form that can be solved, drawn and laid out.
 */
export const completePose = (pose: PoseSpecInput): PoseSpec => check(poseSchema, pose, pose.id, withoutLines);

/** A whole pose as it stands inside a sheet, where it may leave out version and kind. */
export const completeEmbeddedPose = (pose: EmbeddedPoseInput): PoseSpec => check(embeddedPoseSchema, pose, pose.id, withoutLines);

export const completeFigure = (figure: NonNullable<PoseSpecInput['figure']>): FigureSpec =>
  check(figureSchema, figure, 'figure', withoutLines);

export const completeSheet = (sheet: SheetSpecInput): SheetSpec => check(sheetSchema, sheet, sheet.id, withoutLines);
