import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { PaperPage } from '../engine/paper-pages.js';
import { Button } from './button.js';
import { IconButton } from './icon-button.js';
import { useDesk, type Desk } from './use-desk.js';
import { largerZoom, smallerZoom } from './zoom.js';

/** What a figure on the pages opens. */
export interface PaperLink {
  readonly href: string;
  readonly name: string;
}

/** By the number of the figure. */
export type PaperLinks = ReadonlyMap<number, PaperLink>;

/** Over the picture, because that is drawn by the engine, and paper has no links. */
const LinkLayer = ({ page: { width, height, cells }, links }: { readonly page: PaperPage; readonly links: PaperLinks }): JSX.Element => (
  <svg class="paper-links" viewBox={`0 0 ${width} ${height}`}>
    {cells.map(({ number, ...place }) => {
      const link = links.get(number);
      return link && <a key={number} href={link.href} aria-label={link.name}><rect {...place} /></a>;
    })}
  </svg>
);

interface PaperProps {
  readonly links: PaperLinks | undefined;
  readonly page: PaperPage;
  readonly name: string;
  readonly zoom: number;
}

/** The picture has the size of the paper. The one around it says how large that is on the screen. On paper it is as large as the page. */
const Paper = ({ page, name, zoom, links }: PaperProps): JSX.Element => {
  const { svg, format, width, height, readableWidth, texts } = page;
  const shownWidth = readableWidth * zoom;
  return (
    <section class="paper" data-format={format} aria-label={name}>
      <svg
        class="paper-picture"
        viewBox={`0 0 ${width} ${height}`}
        width={`${shownWidth}rem`}
        height={`${(shownWidth * height) / width}rem`}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div class="visually-hidden">
        {texts.map(({ kind, text }, index) => (kind === 'section' ? <h2 key={index}>{text}</h2> : <p key={index}>{text}</p>))}
      </div>
      {links && <LinkLayer page={page} links={links} />}
    </section>
  );
};

const LARGER = 'The page is larger than this window, because its smallest letters could not be read otherwise. Move it to see the rest.';

/** For everybody who cannot drag the page with a finger or scroll it. */
const DeskTools = ({ desk: { zoom, setZoom, fit, pan, room } }: { readonly desk: Desk }): JSX.Element => {
  const [isFitted, setFitted] = useState(false);
  const change = (next: number) => (): void => {
    setFitted(false);
    setZoom(next);
  };
  const isLarger = Object.values(room).some(Boolean);
  return (
    <div class="desk-tools">
      <div class="desk-group" role="group" aria-label="Size of the page">
        <IconButton icon="minus" label="Zoom out" atLimit={smallerZoom(zoom) === zoom} onClick={change(smallerZoom(zoom))} />
        <IconButton icon="plus" label="Zoom in" atLimit={largerZoom(zoom) === zoom} onClick={change(largerZoom(zoom))} />
        <Button onClick={() => { fit(); setFitted(true); }}>Fit page</Button>
      </div>
      <div class="desk-group" role="group" aria-label="Move the page">
        <IconButton icon="backward" label="Move left" atLimit={!room.left} onClick={() => pan(-1, 0)} />
        <IconButton icon="forward" label="Move right" atLimit={!room.right} onClick={() => pan(1, 0)} />
        <IconButton icon="shut" label="Move up" atLimit={!room.up} onClick={() => pan(0, -1)} />
        <IconButton icon="open" label="Move down" atLimit={!room.down} onClick={() => pan(0, 1)} />
      </div>
      <p class="desk-note" role="status">{isFitted && isLarger && LARGER}</p>
    </div>
  );
};

/**
 * The pages of a sheet as they are printed, so large that all of it can be read. A window that is too small for that scrolls,
 * with the arrow keys too. Whatever changes on the pages, the step that was in view stays there.
 */
export const PaperDesk = ({ pages, links }: { readonly pages: readonly PaperPage[]; readonly links?: PaperLinks }): JSX.Element => {
  const desk = useDesk(pages);
  return (
    <div class="desk-place">
      <div ref={desk.ref} class="desk" role="region" aria-label="Pages" tabIndex={0}>
        {pages.map((page, index) => <Paper key={index} page={page} name={`Page ${index + 1} of ${pages.length}`} zoom={desk.zoom} links={links} />)}
      </div>
      <DeskTools desk={desk} />
    </div>
  );
};
