/** The options that say for one print what a sheet file says in its `print`. The file stays as it is. */
import { completeSheet, FormatError, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { parseIntOption, parsePages, parsePaper, parseStyle } from './option-values.js';

/** Each one that was given takes the place of the word of the same name in the file. */
export interface PrintOptions {
  readonly paper?: string;
  readonly style?: string;
  readonly columns?: string;
  /** In the file it is the same word as `columns`: a number of figures in a row, or as many as so many pages take. */
  readonly pages?: string;
}

/** The format knows how many figures fit in a row. Its error names the word of the file, so the option is put before it. */
const withColumns = (sheet: SheetSpec, columns: number): SheetSpec => {
  try {
    return completeSheet({ ...sheet, print: { ...sheet.print, columns } });
  } catch (cause) {
    if (!(cause instanceof FormatError)) throw cause;
    throw new Error(`--columns: ${cause.problems.map(({ message }) => message).join('; ')}`, { cause });
  }
};

export const withPrintOptions = (sheet: SheetSpec, { paper, style, columns, pages }: PrintOptions): SheetSpec => {
  if (columns !== undefined && pages !== undefined) throw new Error('--columns and --pages both say how many figures stand in a row. Leave one out.');
  const look = {
    ...(paper === undefined ? {} : { paper: parsePaper(paper) }),
    ...(style === undefined ? {} : { style: parseStyle(style) }),
    ...(pages === undefined ? {} : { columns: { pages: parsePages(pages) } }),
  };
  const asked = { ...sheet, print: { ...sheet.print, ...look } };
  return columns === undefined ? asked : withColumns(asked, parseIntOption(columns, 'columns'));
};
