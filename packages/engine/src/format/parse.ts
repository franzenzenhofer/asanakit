import { parse as parseYaml } from 'yaml';
import type { z } from 'zod';
import { poseSchema, sequenceSchema, type PoseSpec, type PoseSpecInput, type SequenceSpec } from './schema.js';
import { sheetSchema, type SheetSpec, type SheetSpecInput } from './sheet.js';
import { writtenForm } from './written-form.js';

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

/**
 * YAML is a superset of JSON, so one parser handles both `.pose.yaml` and
 * `.pose.json`. Fail loudly, listing every problem at once - an AI or a human
 * editing a pose file wants the whole list, not the first error.
 */
const parseWith = <T>(schema: z.ZodType<T>, text: string, file: string): T => {
  let raw: unknown;
  try {
    raw = parseYaml(text);
  } catch (error) {
    throw new FormatError(file, [error instanceof Error ? error.message : String(error)]);
  }

  return check(schema, raw, file);
};

export const parsePose = (text: string, file = '<inline>'): PoseSpec => parseWith(poseSchema, text, file);

export const parseSequence = (text: string, file = '<inline>'): SequenceSpec => parseWith(sequenceSchema, text, file);

export const parseSheet = (text: string, file = '<inline>'): SheetSpec => parseWith(sheetSchema, text, file);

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
