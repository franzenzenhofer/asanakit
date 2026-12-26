import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { layPages, type PaperPages } from '../../engine/paper-pages.js';
import type { SheetReading } from '../../engine/sheet-reading.js';
import { MessagePlace } from '../../ui/message.js';
import { PaperDesk } from '../../ui/paper-desk.js';
import { tooManyPagesWords } from '../words.js';

/** The real pages. They are laid out after the title is on the screen, because a long sheet takes a moment. */
export const SheetPages = ({ paper }: { readonly paper: SheetReading['paper'] }): JSX.Element => {
  const [laid, setLaid] = useState<PaperPages>();
  useEffect(() => setLaid(paper && layPages(paper)), [paper]);
  return (
    <div class="sheet-pages">
      <MessagePlace message={laid?.tooMany && { text: tooManyPagesWords(laid.tooMany), tone: 'done', actions: [] }} />
      <PaperDesk pages={laid?.pages ?? []} />
    </div>
  );
};
