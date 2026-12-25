import { isMap, LineCounter, parseDocument as readYaml, type Document } from 'yaml';
import type { z } from 'zod';
import { FormatError, problemOf } from './errors.js';
import type { Fault, Path, Place, Problem } from './problem.js';
import {
  embeddedPoseSchema, figureSchema, poseSchema, sequenceSchema, type EmbeddedPoseInput, type FigureSpec, type PoseSpec, type PoseSpecInput, type SequenceSpec,
} from './schema.js';
import { mismatch, schemaFaults } from './schema-problems.js';
import { sheetSchema, type SheetSpec, type SheetSpecInput } from './sheet.js';
import { isVariation, variationSchema, type AnyPose, type VariationSpec } from './variation.js';
import { FORMAT_VERSION } from './version.js';
import { writtenForm } from './written-form.js';
import { placeIn } from './yaml-place.js';
import { yamlFaults, YAML_RULES } from './yaml-rules.js';

/** A document of any kind. Its `kind` says which one it is; a pose is whole or a variation. */
export type AnyDocument = AnyPose | SheetSpec | SequenceSpec;

type DocumentKind = AnyDocument['kind'];

type DocumentOf<Kind extends DocumentKind> = Extract<Exclude<AnyDocument, VariationSpec>, { readonly kind: Kind }>;

const SCHEMAS: { readonly [Kind in DocumentKind]: z.ZodType<DocumentOf<Kind>> } = {
  pose: poseSchema,
  sheet: sheetSchema,
  sequence: sequenceSchema,
};

const KINDS = Object.keys(SCHEMAS) as DocumentKind[];

/** Finds the place of a path. A document that never was a text has paths and no lines. */
export type Locate = (path: Path) => Place;

export const withoutLines: Locate = (path) => ({ path });

/** A person mends a file from the top down. */
const inOrder = (problems: readonly Problem[]): readonly Problem[] =>
  problems.toSorted((a, b) => (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0));

const check = <T>(schema: z.ZodType<T>, raw: unknown, file: string, locate: Locate): T => {
  const result = schema.safeParse(raw);
  if (result.success) return result.data;
  const faults = schemaFaults(schema, raw, result.error.issues);
  throw new FormatError(file, inOrder(faults.map((fault) => problemOf(fault, locate(fault.path)))));
};

/** The fields of a document, and the way from a path back to its line. */
interface ReadText {
  readonly fields: Readonly<Record<string, unknown>>;
  readonly locate: Locate;
}

/** The YAML of a text, and the way from a path back to its line. */
const readLines = (text: string): { readonly yaml: Document.Parsed; readonly lines: LineCounter; readonly locate: Locate } => {
  const lines = new LineCounter();
  const yaml = readYaml(text, { ...YAML_RULES, lineCounter: lines });
  return { yaml, lines, locate: (path) => placeIn(yaml, lines, path) };
};

/** The places in a text that is a good document, for a problem that shows only beside other documents. It reads the text when it is asked. */
export const placesIn = (text: string): Locate => (path) => readLines(text).locate(path);

/** Another version is the only thing said about a file: we do not know what else would be right or wrong in it. */
const checkVersion = (received: unknown, name: string, locate: Locate): void => {
  if (received === FORMAT_VERSION) return;
  throw new FormatError(name, [problemOf({ code: 'wrong-version', received, allowed: FORMAT_VERSION }, locate(['asanakit']))]);
};

/** The text of one document as plain data that says it is in our format. YAML contains JSON, so this reads both. */
const readText = (text: string, name: string): ReadText => {
  const { yaml, lines, locate } = readLines(text);
  const version = isMap(yaml.contents) ? yaml.contents.get('asanakit') : undefined;
  // Before the text itself is judged, but only by a number: where the text is broken, a word may be a part of the next line.
  if (typeof version === 'number') checkVersion(version, name, locate);
  const faults = yamlFaults(yaml, lines);
  if (faults.length > 0) throw new FormatError(name, inOrder(faults.map((fault) => problemOf(fault, fault))));
  const fields = yaml.toJS() as Readonly<Record<string, unknown>>;
  checkVersion(fields['asanakit'], name, locate);
  return { fields, locate };
};

const kindFault = (received: unknown, wanted: readonly DocumentKind[]): Fault => {
  const known = KINDS.find((kind) => kind === received);
  return known === undefined ? mismatch(received, { what: 'words', words: KINDS }) : { code: 'wrong-kind', received: known, wanted };
};

interface ReadKind<Kind extends DocumentKind> extends ReadText {
  readonly kind: Kind;
}

/** The text of a document of one of these kinds, with nothing in it checked but that. */
const readKind = <Kind extends DocumentKind>(wanted: readonly Kind[], text: string, name: string): ReadKind<Kind> => {
  const { fields, locate } = readText(text, name);
  const kind = wanted.find((candidate) => candidate === fields['kind']);
  if (kind === undefined) throw new FormatError(name, [problemOf(kindFault(fields['kind'], wanted), locate(['kind']))]);
  return { kind, fields, locate };
};

/**
 * The one way from a text to a document: version, kind, then everything else, and there all
 * problems at once, because whoever mends a file wants the whole list.
 */
const readAs = <Kind extends DocumentKind>(wanted: Kind, text: string, name: string): DocumentOf<Kind> => {
  const { fields, locate } = readKind([wanted], text, name);
  return check<DocumentOf<Kind>>(SCHEMAS[wanted], fields, name, locate);
};

/** A variation keeps the form its author gave it: a default filled in here would override the base. */
const checkVariation = ({ fields, locate }: ReadText, name: string): VariationSpec =>
  writtenForm(variationSchema, check(variationSchema, fields, name, locate)) as VariationSpec;

/** A document of any kind. The error lists what is wrong with the text, under the name given here. */
export const parseDocument = (text: string, name: string): AnyDocument => {
  const read = readKind(KINDS, text, name);
  if (read.kind === 'pose' && isVariation(read.fields)) return checkVariation(read, name);
  return check<AnyDocument>(SCHEMAS[read.kind], read.fields, name, read.locate);
};

/** A pose as its file says it: whole, or a variation that still has to be put together with its base. */
export const parseAnyPose = (text: string, file = '<inline>'): AnyPose => {
  const read = readKind(['pose'], text, file);
  return isVariation(read.fields) ? checkVariation(read, file) : check(poseSchema, read.fields, file, read.locate);
};

/** A whole pose. A variation is refused: without its base nobody knows the figure. */
export const parsePose = (text: string, file = '<inline>'): PoseSpec => {
  const { fields, locate } = readKind(['pose'], text, file);
  if (isVariation(fields)) throw new FormatError(file, [problemOf({ code: 'base-needed' }, locate(['extends']))]);
  return check(poseSchema, fields, file, locate);
};

export const parseSequence = (text: string, file = '<inline>'): SequenceSpec => readAs('sequence', text, file);

export const parseSheet = (text: string, file = '<inline>'): SheetSpec => readAs('sheet', text, file);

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

/** A pose as it stands inside a sheet, where it may leave out version and kind. */
export const completeEmbeddedPose = (pose: EmbeddedPoseInput): PoseSpec => check(embeddedPoseSchema, pose, pose.id, withoutLines);

export const completeFigure = (figure: NonNullable<PoseSpecInput['figure']>): FigureSpec =>
  check(figureSchema, figure, 'figure', withoutLines);

export const completeSheet = (sheet: SheetSpecInput): SheetSpec => check(sheetSchema, sheet, sheet.id, withoutLines);
