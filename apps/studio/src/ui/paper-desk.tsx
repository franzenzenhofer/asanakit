import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { PaperPage } from '../engine/paper-pages.js';

/** The picture has the size of the paper. The one around it says how large that is on the screen. */
const Paper = ({ page, name }: { readonly page: PaperPage; readonly name: string }): JSX.Element => {
  const { svg, width, height, readableWidth, texts } = page;
  return (
    <section class="paper" aria-label={name}>
      <svg
        class="paper-picture"
        viewBox={`0 0 ${width} ${height}`}
        width={`${readableWidth}rem`}
        height={`${(readableWidth * height) / width}rem`}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div class="visually-hidden">
        {texts.map(({ kind, text }, index) => (kind === 'section' ? <h2 key={index}>{text}</h2> : <p key={index}>{text}</p>))}
      </div>
    </section>
  );
};

/**
 * Where a window that is too narrow for the paper starts: in the middle while only empty edges are out of view, or else at the
 * left, so that no line loses its beginning.
 */
const startAt = (desk: HTMLElement, edge: number): number => {
  const hidden = desk.scrollWidth - desk.clientWidth;
  const paper = desk.querySelector('.paper')?.clientWidth ?? 0;
  const toEdge = edge * paper;
  return hidden / 2 <= (desk.scrollWidth - paper) / 2 + toEdge ? hidden / 2 : toEdge;
};

/**
 * The pages of a sheet as they are printed, so large that all of it can be read. A window that is too small for that scrolls,
 * with the arrow keys too.
 */
export const PaperDesk = ({ pages }: { readonly pages: readonly PaperPage[] }): JSX.Element => {
  const desk = useRef<HTMLDivElement>(null);
  const [first] = pages;
  useLayoutEffect(() => {
    if (desk.current !== null && first !== undefined) desk.current.scrollLeft = startAt(desk.current, first.edge);
  }, [first?.readableWidth]);
  return (
    <div ref={desk} class="desk" role="region" aria-label="Pages" tabIndex={0}>
      {pages.map((page, index) => <Paper key={index} page={page} name={`Page ${index + 1} of ${pages.length}`} />)}
    </div>
  );
};
