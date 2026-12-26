import type { Skeleton } from '@franzenzenhofer/asanakit-engine';

/**
 * Gives the bytes of one file of the folder `fonts` of the engine, `@franzenzenhofer/asanakit-engine/fonts/<file>`. It is asked
 * for the faces that a document needs and for no other. A PDF has this font inside, or there is no PDF.
 */
export type ReadFont = (file: string) => Promise<Uint8Array>;

export interface PdfOptions {
  /** The name of the document. A viewer shows it in place of the name of the file. */
  readonly title: string;
  readonly readFont: ReadFont;
}

export interface SheetPdfOptions {
  readonly readFont: ReadFont;
  /** Drawn instead of solving the figures, one for each step of `expandSheet`, in its order. */
  readonly skeletons?: readonly Skeleton[];
}
