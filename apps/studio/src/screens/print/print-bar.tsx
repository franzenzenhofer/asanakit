import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { PaperPages } from '../../engine/paper-pages.js';
import type { Source } from '../../engine/work.js';
import { documentFile, pagePng, sheetPdf, type Exported } from '../../share/export.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { MessagePlace } from '../../ui/message.js';
import { FileList } from '../export/file-list.js';
import { useExport, type FileOffer } from '../export/use-export.js';

interface PrintBarProps {
  readonly name: string;
  readonly laid: PaperPages | undefined;
  readonly print: () => void;
  readonly pagesNow: () => PaperPages;
  readonly saved: () => Promise<Source>;
}

type Files = Pick<PrintBarProps, 'name' | 'pagesNow' | 'saved'>;

/** Before a file leaves the device the sheet is stored, whatever the file shows of it. */
const pdfOffer = ({ name, pagesNow, saved }: Files): FileOffer => ({
  label: 'PDF', busyLabel: 'Preparing PDF', make: async (): Promise<Exported> => {
    await saved();
    return sheetPdf(name, pagesNow());
  },
});

const pageOffer = ({ name, pagesNow, saved }: Files, index: number): FileOffer => ({
  label: `Save page ${index + 1}`, busyLabel: `Preparing page ${index + 1}`, make: async (): Promise<Exported> => {
    await saved();
    return pagePng(name, pagesNow(), index);
  },
});

const sheetOffer = ({ saved }: Files): FileOffer => ({
  label: 'Save sheet file', note: 'The sheet itself with all its asanas as .sheet.yaml, to keep or to open on another device', busyLabel: 'Preparing file',
  make: async () => documentFile(await saved()),
});

/**
 * What can be done with the pages. Several PNG are saved one by one: a browser asks before a page may save more than one file
 * at once, and some save only the last.
 */
export const PrintBar = ({ laid, print, ...files }: PrintBarProps): JSX.Element => {
  const [open, setOpen] = useState<'png' | 'files'>();
  const { isBusy, message, save } = useExport();
  const pages = laid?.pages ?? [];
  const isUndecided = laid === undefined || laid.tooMany !== undefined;
  const close = (): void => setOpen(undefined);
  return (
    <div class="print-bar" aria-busy={isBusy}>
      <MessagePlace message={message} />
      <Button kind="primary" onClick={print} disabled={isUndecided}>Print</Button>
      <Button onClick={() => save(pdfOffer(files))} disabled={isUndecided} busy={isBusy}>PDF</Button>
      <Button onClick={() => (pages.length === 1 ? save(pageOffer(files, 0)) : setOpen('png'))} disabled={isUndecided} busy={isBusy}>PNG</Button>
      <Button onClick={() => setOpen('files')}>Files</Button>
      {open === 'png' && <Dialog title="PNG" onClose={close}><p>One picture for each page.</p><FileList offers={pages.map((_, index) => pageOffer(files, index))} /></Dialog>}
      {open === 'files' && <Dialog title="Files" onClose={close}><FileList offers={[sheetOffer(files)]} /></Dialog>}
    </div>
  );
};
