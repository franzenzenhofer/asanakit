/** Files beside the pages of a print that look like pages of it: what an earlier, longer one left behind. */
import { readdir } from 'node:fs/promises';
import { basename, dirname, extname } from 'node:path';

/** Every name a page of `out` can have. Three digits are enough for a sheet, and a year is not a page. */
const isPageOf = (out: string, name: string): boolean => {
  const extension = extname(out);
  const stem = basename(out, extension);
  if (name === basename(out)) return true;
  if (!name.startsWith(`${stem}-`) || !name.endsWith(extension)) return false;
  return /^\d{1,3}$/.test(name.slice(stem.length + 1, -extension.length));
};

/**
 * Whoever prints `week-*.png` would print an old page 3 with the new ones. It is only named: nobody but the user knows
 * whether it is an old page, so it is neither deleted nor a reason to refuse the print.
 */
export const sayOtherPages = async (out: string, written: readonly string[]): Promise<void> => {
  const own = new Set(written.map((path) => basename(path)));
  const others = (await readdir(dirname(out))).filter((name) => isPageOf(out, name) && !own.has(name)).sort();
  if (others.length === 0) return;
  process.stderr.write(
    `asanakit: not pages of this print, but named like them: ${others.join(', ')} in ${dirname(out)}. Delete them if they are from an earlier one.\n`,
  );
};
