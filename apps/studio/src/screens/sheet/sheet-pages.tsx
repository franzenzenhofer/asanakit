import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { layPages, type PaperPages } from '../../engine/paper-pages.js';
import type { SheetReading } from '../../engine/sheet-reading.js';
import { MessagePlace } from '../../ui/message.js';
import { PaperDesk, type PaperLinks } from '../../ui/paper-desk.js';
import { tooManyPagesWords } from '../words.js';
import { stepAddress } from './step-address.js';

/** A step on both sides has two figures, and each of them opens the asana. */
const linksIn = (sections: SheetReading['sections']): PaperLinks => new Map(sections.flatMap(({ steps }) => steps).flatMap(({ opens, words }) =>
  (opens === undefined ? [] : words.numbers.map((number) => [number, { href: stepAddress(opens), name: `Open ${words.name}` }] as const))));

interface Laid extends PaperPages {
  /** Of the very sheet that is drawn on the pages: a tap on a figure opens that one, also while the next pages are laid out. */
  readonly links: PaperLinks;
}

/** The real pages. They are laid out after the title is on the screen, because a long sheet takes a moment. */
export const SheetPages = ({ reading }: { readonly reading: SheetReading | undefined }): JSX.Element => {
  const [laid, setLaid] = useState<Laid>();
  useEffect(() => setLaid(reading?.paper && { ...layPages(reading.paper), links: linksIn(reading.sections) }), [reading]);
  return (
    <div class="sheet-pages">
      <MessagePlace message={laid?.tooMany && { text: tooManyPagesWords(laid.tooMany), tone: 'done', actions: [] }} />
      <PaperDesk pages={laid?.pages ?? []} {...(laid && { links: laid.links })} />
    </div>
  );
};
