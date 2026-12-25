import { isMap, parseDocument as readYaml } from 'yaml';
import type { z } from 'zod';
import { poseSchema, sequenceSchema, type PoseSpec, type PoseSpecInput, type SequenceSpec } from './schema.js';
import { sheetSchema, type SheetSpec, type SheetSpecInput } from './sheet.js';
import { FORMAT_VERSION, versionProblem } from './version.js';
import { writtenForm } from './written-form.js';
import { yamlProblems, YAML_RULES } from './yaml-rules.js';

/** A document of any kind. Its `kind` says which one it is. */
export type AnyDocument = PoseSpec | SheetSpec | SequenceSpec;

type DocumentKind = AnyDocument['kind'];

type DocumentOf<Kind extends DocumentKind> = Extract<AnyDocument, { readonly kind: Kind }>;

const SCHEMAS: { readonly [Kind in DocumentKind]: z.ZodType<DocumentOf<Kind>> } = {
  pose: poseSchema,
  sheet: sheetSchema,
  sequence: sequenceSchema,
};

const KINDS = Object.keys(SCHEMAS) as DocumentKind[];

/** Every failure asanakit raises on bad input, so a CLI can print it without a stack trace. */
export class FormatError extends Error {
  constructor(
    readonly file: string,
    readonly problems: readonly string[],
  ) {
    super(`${file}: ${problems.length} problem(s)\n  - ${problems.join('\n  - ')}`);
    this.name = 'FormatError';
  }
}

const describeIssue = (issue: z.core.$ZodIssue): string => {
  const path = issue.path.length > 0 ? issue.path.join('.') : '(root)';
  return `${path}: ${issue.message}`;
};

const check = <T>(schema: z.ZodType<T>, raw: unknown, file: string): T => {
  const result = schema.safeParse(raw);
  if (!result.success) throw new FormatError(file, result.error.issues.map(describeIssue));
  return result.data;
};

/** Another version is the only thing said about a file: we do not know what else would be right or wrong in it. */
const checkVersion = (version: unknown, name: string): void => {
  if (version !== FORMAT_VERSION) throw new FormatError(name, [`asanakit: ${versionProblem(version, 'file')}`]);
};

/** The text of one document as plain data that says it is in our format. YAML contains JSON, so this reads both. */
const readFields = (text: string, name: string): Readonly<Record<string, unknown>> => {
  const yaml = readYaml(text, YAML_RULES);
  const version = isMap(yaml.contents) ? yaml.contents.get('asanakit') : undefined;
  // Before the text itself is judged, but only by a number: where the text is broken, a word may be a part of the next line.
  if (typeof version === 'number') checkVersion(version, name);
  const problems = yamlProblems(yaml);
  if (problems.length > 0) throw new FormatError(name, problems);
  const fields = yaml.toJS() as Readonly<Record<string, unknown>>;
  checkVersion(fields.asanakit, name);
  return fields;
};

const kindProblem = (found: unknown, wanted: readonly DocumentKind[]): string => {
  const known = KINDS.find((kind) => kind === found);
  if (known !== undefined) return `this is a ${known}, and a ${wanted.join(' or a ')} is needed here`;
  const problem = found === undefined || found === null ? 'kind is missing' : `unknown kind ${JSON.stringify(found)}`;
  return `${problem}; allowed: ${KINDS.join(', ')}`;
};

/**
 * The one way from a text to a document: version, kind, then everything else, and there all
 * problems at once, because whoever mends a file wants the whole list.
 */
const readAs = <Kind extends DocumentKind>(wanted: readonly Kind[], text: string, name: string): DocumentOf<Kind> => {
  const fields = readFields(text, name);
  const kind = wanted.find((candidate) => candidate === fields.kind);
  if (kind === undefined) throw new FormatError(name, [`kind: ${kindProblem(fields.kind, wanted)}`]);
  return check<DocumentOf<Kind>>(SCHEMAS[kind], fields, name);
};

/** A document of any kind. The error lists what is wrong with the text, under the name given here. */
export const parseDocument = (text: string, name: string): AnyDocument => readAs(KINDS, text, name);

export const parsePose = (text: string, file = '<inline>'): PoseSpec => readAs(['pose'], text, file);

export const parseSequence = (text: string, file = '<inline>'): SequenceSpec => readAs(['sequence'], text, file);

export const parseSheet = (text: string, file = '<inline>'): SheetSpec => readAs(['sheet'], text, file);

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
export const completePose = (pose: PoseSpecInput): PoseSpec => check(poseSchema, pose, pose.id);

export const completeSheet = (sheet: SheetSpecInput): SheetSpec => check(sheetSchema, sheet, sheet.id);
