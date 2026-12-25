import type { SheetSpec } from '../format/sheet.js';
import { PAPERS, type PaperId } from '../format/vocabulary.js';

/** Physical page in millimetres; sheet-page SVGs use 1 unit = 1 mm. */
export interface PaperSpec {
  readonly id: PaperId;
  readonly widthMm: number;
  readonly heightMm: number;
}

/** The paper a sheet prints on, orientation applied. */
export const paperFor = (sheet: Pick<SheetSpec, 'paper' | 'orientation'>): PaperSpec => {
  const base: PaperSpec = PAPERS[sheet.paper];
  return sheet.orientation === 'landscape'
    ? { ...base, widthMm: base.heightMm, heightMm: base.widthMm }
    : base;
};
