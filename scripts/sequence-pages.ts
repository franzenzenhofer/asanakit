/** The pages a teacher prints: a bundled sequence with every sheet setting at its default. */
import { layoutSheet, type Library, renderSheetPages, type SequenceSpec, sheetSchema } from '@franzenzenhofer/asanakit-engine';

export const sequencePages = (sequence: SequenceSpec, library: Library): string[] => {
  const { asanakit, id, name, description, sections } = sequence;
  const sheet = sheetSchema.parse({ asanakit, id, name, description, sections });
  return renderSheetPages(layoutSheet(sheet, (poseId) => library.poses.get(poseId)));
};
