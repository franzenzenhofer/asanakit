import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { layPages, type PaperPages } from '../../engine/paper-pages.js';
import type { SheetReading } from '../../engine/sheet-reading.js';
import { formatRoute } from '../../router.js';
import { MessagePlace } from '../../ui/message.js';
import { PaperDesk, type PaperLinks } from '../../ui/paper-desk.js';
import { tooManyPagesWords } from '../words.js';

/** A step on both sides has two figures, and each of them opens the asana. */
const linksIn = (sections: SheetReading['sections']): PaperLinks => new Map(sections.flatMap(({ steps }) => steps).flatMap(({ opens, words }) =>
  (opens === undefined ? [] : words.numbers.map((number) => [number, { href: formatRoute({ page: 'asana', id: opens }), name: `Open ${words.name}` }] as const))));

/** The real pages. They are laid out after the title is on the screen, because a long sheet takes a moment. */
export const SheetPages = ({ reading }: { readonly reading: SheetReading | undefined }): JSX.Element => {
  const paper = reading?.paper;
  const links = useMemo(() => linksIn(reading?.sections ?? []), [reading]);
  const [laid, setLaid] = useState<PaperPages>();
  useEffect(() => setLaid(paper && layPages(paper)), [paper]);
  return (
    <div class="sheet-pages">
      <MessagePlace message={laid?.tooMany && { text: tooManyPagesWords(laid.tooMany), tone: 'done', actions: [] }} />
      <PaperDesk pages={laid?.pages ?? []} links={links} />
    </div>
  );
};
