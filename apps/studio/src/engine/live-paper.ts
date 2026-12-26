import type { SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { askNewest } from './ask-newest.js';
import type { PaperPages } from './paper-pages.js';

interface Listener {
  readonly onPages: (pages: PaperPages) => void;
  /** The pages could not be made, and this place makes no more. */
  readonly onFailure: () => void;
}

/** Lays out one state of a sheet after the other. */
export interface LivePaper {
  readonly show: (sheet: SheetSpec) => void;
  readonly end: () => void;
}

/** The pages of the newest state of a sheet, for as long as somebody changes it. */
export const startLivePaper = ({ onPages, onFailure }: Listener): LivePaper => {
  const worker = new Worker(new URL('./paper-worker.ts', import.meta.url), { type: 'module' });
  const { ask, end } = askNewest<SheetSpec, PaperPages>(worker, { onAnswer: onPages, onFailure });
  return { show: ask, end };
};
