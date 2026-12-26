/** Sentences of the asana editor. */
import type { FigureView } from '../../engine/render.js';

export const NO_OWN_VARIATIONS = 'Your own asanas cannot be opened, so the variations you made are not offered.';

/** Below the command that mirrors: what it did, or why it has nothing to do. */
export const sideWords = ({ isSided, shows }: { readonly isSided: boolean; readonly shows: FigureView['pose']['shows'] }): string => {
  if (!isSided) return 'Left and right are alike in this asana.';
  return shows === undefined ? '' : `This is the ${shows} side.`;
};
