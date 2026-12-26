import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { startLivePaper, type LivePaper } from '../../engine/live-paper.js';
import type { PaperPages } from '../../engine/paper-pages.js';
import type { SheetDraft } from '../../engine/sheet-draft.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { PaperDesk } from '../../ui/paper-desk.js';
import { noPagesWords, tooManyPagesWords } from '../words.js';

interface Laid {
  readonly pages: PaperPages | undefined;
  readonly hasFailed: boolean;
  readonly retry: () => void;
}

/** The last pages stay until the next ones are there. */
const usePages = (paper: SheetDraft['paper']): Laid => {
  const [pages, setPages] = useState<PaperPages>();
  const [hasFailed, setFailed] = useState(false);
  const live = useRef<LivePaper>();
  useEffect(() => {
    if (hasFailed) return undefined;
    live.current = startLivePaper({ onPages: setPages, onFailure: () => setFailed(true) });
    return (): void => live.current?.end();
  }, [hasFailed]);
  useEffect(() => {
    if (!hasFailed && paper !== undefined) live.current?.show(paper);
  }, [paper, hasFailed]);
  return { pages, hasFailed, retry: () => setFailed(false) };
};

/** The real pages of the sheet as it is at this moment. */
export const LivePages = ({ draft: { paper, missing } }: { readonly draft: SheetDraft }): JSX.Element => {
  const { pages, hasFailed, retry } = usePages(paper);
  const messageOf = (): Message | undefined => {
    if (paper === undefined) return { text: noPagesWords(missing), tone: 'error', actions: [] };
    if (hasFailed) return { text: 'The pages could not be loaded. Check the connection and try again.', tone: 'error', actions: [{ label: 'Retry', run: retry }] };
    return pages?.tooMany && { text: tooManyPagesWords(pages.tooMany), tone: 'done', actions: [] };
  };
  return (
    <div class="sheet-pages">
      <MessagePlace message={messageOf()} />
      <PaperDesk pages={paper === undefined ? [] : pages?.pages ?? []} />
    </div>
  );
};
