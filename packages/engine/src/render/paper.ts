import type { SheetSpec } from '../format/sheet.js';
import { PAPERS, type PaperId } from '../format/vocabulary.js';

/** Physical page in millimetres; sheet-page SVGs use 1 unit = 1 mm. */
export interface PaperSpec {
  readonly id: PaperId;
  readonly widthMm: number;
  readonly heightMm: number;
}

/** The paper a sheet prints on, orientation applied. */
export const paperFor = ({ paper, orientation }: SheetSpec['print']): PaperSpec => {
  const base: PaperSpec = PAPERS[paper];
  return orientation === 'landscape'
    ? { ...base, widthMm: base.heightMm, heightMm: base.widthMm }
    : base;
};
