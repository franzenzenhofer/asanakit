import { useEffect, useState } from 'preact/hooks';
import { layPages, type PaperPages } from '../../engine/paper-pages.js';
import type { PrintedSheet } from '../../engine/print-choices.js';

/** While somebody types a footer the pages wait this long for the next letter, in milliseconds. A long sheet takes a phone a second. */
const REST = 150;

interface Laid extends PaperPages {
  readonly sheet: PrintedSheet;
}

interface Printing {
  /** The pages of the last moment of rest. */
  readonly laid: PaperPages | undefined;
  readonly print: () => void;
  /** The pages of the sheet as it is chosen now, also while those of before are still seen. */
  readonly pagesNow: () => PaperPages;
}

/** The pages of a sheet, and the way to the printer. What is printed is always the sheet as it is chosen now, never pages from before. */
export const usePrint = (sheet: PrintedSheet): Printing => {
  const [laid, setLaid] = useState<Laid>();
  const [isAsked, setAsked] = useState(false);
  const isCurrent = laid?.sheet === sheet;
  const print = (): void => { if (laid?.tooMany === undefined) window.print(); };

  useEffect(() => {
    const timer = setTimeout(() => setLaid({ sheet, ...layPages(sheet) }), laid === undefined ? 0 : REST);
    return (): void => clearTimeout(timer);
  }, [sheet]);
  useEffect(() => {
    if (!isAsked || !isCurrent) return;
    setAsked(false);
    print();
  }, [isAsked, isCurrent]);

  const pagesNow = (): PaperPages => (isCurrent ? laid : layPages(sheet));
  return { laid, pagesNow, print: isCurrent ? print : (): void => setAsked(true) };
};
