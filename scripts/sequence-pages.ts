/** The pages a teacher prints: a bundled sequence with every sheet setting at its default. */
import type { Library } from '../src/library/index.js';
import { sheetSchema, type SequenceSpec } from '../src/model/index.js';
import { layoutSheet, renderSheetPages } from '../src/render/index.js';

export const sequencePages = (sequence: SequenceSpec, library: Library): string[] => {
  const { asanakit, id, name, description, sections } = sequence;
  const sheet = sheetSchema.parse({ asanakit, id, name, description, sections });
  return renderSheetPages(layoutSheet(sheet, (poseId) => library.poses.get(poseId)));
};
