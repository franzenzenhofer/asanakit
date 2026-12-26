import { useState } from 'preact/hooks';
import type { Exported, ExportFault } from '../../share/export.js';
import { saveFile } from '../../share/save-file.js';
import type { Message } from '../../ui/message.js';
import { painted } from '../../ui/painted.js';
import { exportFaultWords } from './words.js';

/** One file that can be made. */
export interface FileOffer {
  /** On its button. */
  readonly label: string;
  /** What it is, for somebody who does not know the ending. */
  readonly note?: string;
  /** What is said while it is made, such as "Preparing PDF". */
  readonly busyLabel: string;
  readonly make: () => Promise<Exported>;
}

interface Export {
  readonly isBusy: boolean;
  /** What goes on, or what went wrong. */
  readonly message: Message | undefined;
  /** Makes the file and hands it to the browser. A second press while one is made does nothing. */
  readonly save: (offer: FileOffer) => void;
}

const made = async ({ make }: FileOffer): Promise<Exported> => {
  try {
    return await make();
  } catch (error) {
    // A letter the font does not have, for one. Whatever it is, somebody waits for the file and has to know.
    console.error('asanakit Studio: no file was made.', error);
    return { fault: { code: 'failed', reason: error instanceof Error ? error.message : String(error) } };
  }
};

/** `offers` is everything that can be made now. A label stands for the same file as long as the screen is shown, so Retry finds what it is by then. */
export const useExport = (offers: readonly FileOffer[]): Export => {
  const [busy, setBusy] = useState<FileOffer>();
  const [failed, setFailed] = useState<{ readonly label: string; readonly fault: ExportFault }>();

  const save = async (offer: FileOffer): Promise<void> => {
    if (busy !== undefined) return;
    setFailed(undefined);
    setBusy(offer);
    await painted();
    const file = await made(offer);
    if ('fault' in file) setFailed({ label: offer.label, fault: file.fault });
    else saveFile(file);
    setBusy(undefined);
  };

  const message = (): Message | undefined => {
    if (busy !== undefined) return { text: busy.busyLabel, tone: 'done', actions: [] };
    if (failed === undefined) return undefined;
    const actions = offers.filter(({ label }) => label === failed.label).map((offer) => ({ label: 'Retry', run: (): void => void save(offer) }));
    return { text: exportFaultWords(failed.fault), tone: 'error', actions };
  };
  return { isBusy: busy !== undefined, message: message(), save: (offer) => void save(offer) };
};
