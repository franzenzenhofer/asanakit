import type { SheetSpecInput } from '@franzenzenhofer/asanakit-engine';

/** A step on both sides is one step here, as in the list. */
export const stepCount = ({ sections = [] }: Pick<SheetSpecInput, 'sections'>): number =>
  sections.reduce((count, { steps }) => count + steps.length, 0);
