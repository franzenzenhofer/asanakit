import type { SheetSpec } from '@franzenzenhofer/asanakit-engine';
import type { PaperPages } from './paper-pages.js';

interface Listener {
  readonly onPages: (pages: PaperPages) => void;
  /** The pages could not be made, and this place makes no more. */
  readonly onFailure: () => void;
}

/** Lays out one state of a sheet after the other. */
export interface LivePaper {
  readonly show: (sheet: SheetSpec) => void;
  readonly end: () => void;
}

/** While one state is laid out only the newest of those that come is kept, so the pages are never far behind the hands. */
export const startLivePaper = ({ onPages, onFailure }: Listener): LivePaper => {
  const worker = new Worker(new URL('./paper-worker.ts', import.meta.url), { type: 'module' });
  let isBusy = false;
  let newest: SheetSpec | undefined;
  const send = (): void => {
    if (isBusy || newest === undefined) return;
    isBusy = true;
    worker.postMessage(newest);
    newest = undefined;
  };
  worker.addEventListener('message', ({ data }: MessageEvent<PaperPages>) => {
    isBusy = false;
    onPages(data);
    send();
  });
  worker.addEventListener('error', () => {
    worker.terminate();
    onFailure();
  });
  return {
    show: (sheet): void => {
      newest = sheet;
      send();
    },
    end: () => worker.terminate(),
  };
};
