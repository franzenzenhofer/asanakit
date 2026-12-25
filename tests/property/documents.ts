import {
  completePose, jsonSchema, type DocumentKind, type PoseSpec, type PoseSpecInput, type SheetSpecInput, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import * as fc from 'fast-check';
import { follow, valueOf, type Schema } from './from-schema.js';
import { anyNumbers, fileNumbers, type Numbers } from './values.js';

export const schemaOf = (kind: DocumentKind): Schema => jsonSchema(kind);

/** Of the kind `pose` there are two sorts, whole poses and variations, so the caller says by its fields which one is meant. */
const documentsOf = <Document>(kind: DocumentKind, isMeant: (fields: Readonly<Record<string, Schema>>) => boolean, numbers: Numbers): fc.Arbitrary<Document> => {
  const root = schemaOf(kind);
  const meant = (root.anyOf ?? [root]).find((option) => isMeant(follow(root, option).properties ?? {}));
  if (meant === undefined) throw new Error(`no schema for such a ${kind}`);
  return valueOf({ root, numbers }, meant) as fc.Arbitrary<Document>;
};

const isVariation = (fields: object): boolean => 'extends' in fields;
const isWhole = (fields: object): boolean => !isVariation(fields);

/** Whole poses as an author writes them: a default may be given or left out. */
export const poses = documentsOf<PoseSpecInput>('pose', isWhole, fileNumbers);
export const variations = documentsOf<VariationSpec>('pose', isVariation, fileNumbers);
export const sheets = documentsOf<SheetSpecInput>('sheet', () => true, fileNumbers);

/** The same with numbers a file cannot hold exactly, as a drag of the mouse leaves them. */
export const unroundedPoses = documentsOf<PoseSpecInput>('pose', isWhole, anyNumbers);

/** Poses with every default filled in: the form that is solved and that a library holds. */
export const wholePoses: fc.Arbitrary<PoseSpec> = poses.map(completePose);

/** Whole poses, each with an id of its own. */
const shelves = fc.uniqueArray(wholePoses, { selector: ({ id }) => id, minLength: 1, maxLength: 3 });

/** The sheet with these poses in its list. A step has a side only where its pose says which one it shows. */
const withPoses = (sheet: SheetSpecInput, shelf: readonly PoseSpec[]): SheetSpecInput => ({
  ...sheet,
  poses: [...shelf],
  sections: (sheet.sections ?? []).map((section) => ({
    ...section,
    steps: section.steps.map((step) => {
      const pose = shelf[step.pose.length % shelf.length] as PoseSpec;
      return { ...step, pose: pose.id, side: pose.shows === undefined ? 'none' as const : step.side };
    }),
  })),
});

/** Sheets that carry every pose whole and can be drawn. */
export const carryingSheets: fc.Arbitrary<SheetSpecInput> = fc.tuple(sheets, shelves).map(([sheet, shelf]) => withPoses(sheet, shelf));
