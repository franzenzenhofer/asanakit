/** The pages a teacher prints: a bundled sequence with every sheet setting at its default. */
import { completeSheet, layoutSheet, type Library, renderSheetPages, type SequenceSpec } from '@franzenzenhofer/asanakit-engine';

export const sequencePages = (sequence: SequenceSpec, library: Library): string[] => {
  const { asanakit, id, name, description, sections } = sequence;
  const sheet = completeSheet({ asanakit, kind: 'sheet', id, name, description, sections });
  return renderSheetPages(layoutSheet(sheet, { library: library.poses }));
};
