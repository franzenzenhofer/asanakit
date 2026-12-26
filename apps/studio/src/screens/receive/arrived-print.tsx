import type { JSX } from 'preact';
import { PrintedPages, PrintPage } from '../print/print-preview.js';
import type { OpenSheet } from '../sheet/load-sheet.js';

interface ArrivedPrintProps {
  readonly id: string;
  readonly sheet: OpenSheet;
  readonly onBack: () => void;
}

/** The preview of any other sheet, for one that no record holds. The choices count for this print, and nothing is stored. */
export const ArrivedPrint = ({ id, sheet, onBack }: ArrivedPrintProps): JSX.Element => (
  <PrintPage name={sheet.reading.name} onBack={onBack}>
    <PrintedPages id={id} print={{ open: sheet }} onChoice={() => undefined} />
  </PrintPage>
);
