export interface FontFace {
  /** Its name in the folder `fonts` of this package: `@franzenzenhofer/asanakit-engine/fonts/<file>`. */
  readonly file: string;
  readonly weight: number;
  readonly style: 'normal' | 'italic';
}

export const REGULAR: FontFace = { file: 'SourceSans3-Regular.ttf', weight: 400, style: 'normal' };
export const ITALIC: FontFace = { file: 'SourceSans3-It.ttf', weight: 400, style: 'italic' };
export const SEMIBOLD: FontFace = { file: 'SourceSans3-Semibold.ttf', weight: 600, style: 'normal' };
export const BOLD: FontFace = { file: 'SourceSans3-Bold.ttf', weight: 700, style: 'normal' };

/**
 * The one font of every picture. An output that turns text into pixels or embeds it (PNG, PDF) takes these files and
 * no other, so a picture is the same on every machine. The faces are the ones the renderer asks for.
 */
export const FONT: { readonly family: string; readonly cssFamily: string; readonly faces: readonly FontFace[] } = {
  family: 'Source Sans 3',
  /** For the SVG. A browser without the font takes its own sans-serif. The quotes are needed: a word starts with a digit. */
  cssFamily: "'Source Sans 3', sans-serif",
  faces: [REGULAR, ITALIC, SEMIBOLD, BOLD],
};
