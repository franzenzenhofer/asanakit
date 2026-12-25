import { FORMAT_VERSION, type SequenceSpec, type SheetSpecInput } from '../format/index.js';

/** An empty sheet with one section to put steps in. */
export const blankSheet = (): SheetSpecInput => ({
  asanakit: FORMAT_VERSION,
  kind: 'sheet',
  id: 'my-sheet',
  name: 'My Practice Sheet',
  sections: [{ name: 'Practice', steps: [] }],
});

/**
 * A sheet with the steps of a sequence and every print setting at its default. The
 * description stays behind: a page prints it on one line, and those of the bundled
 * sequences are longer than the paper is wide.
 */
export const sheetFromSequence = ({ id, name, sections }: SequenceSpec): SheetSpecInput => ({
  asanakit: FORMAT_VERSION,
  kind: 'sheet',
  id: `${id}-sheet`,
  name,
  sections,
});
