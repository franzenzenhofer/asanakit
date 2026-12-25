import { FORMAT_VERSION, type SheetSpecInput } from '../format/index.js';

/** An empty sheet with one section to put steps in. */
export const blankSheet = (): SheetSpecInput => ({
  asanakit: FORMAT_VERSION,
  kind: 'sheet',
  id: 'my-sheet',
  name: 'My Practice Sheet',
  sections: [{ name: 'Practice', steps: [] }],
});
