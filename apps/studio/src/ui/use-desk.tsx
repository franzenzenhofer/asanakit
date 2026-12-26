import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PaperPage } from '../engine/paper-pages.js';
import { fittingZoom, roomAround, startLeft, type Room } from './zoom.js';

/** A step on the paper, and where it stands in the window. */
interface Seen {
  readonly step: string;
  readonly x: number;
  readonly y: number;
  readonly paper: number;
  readonly isAtTop: boolean;
}

/** Every page of a sheet has the same width. */
const paperWidth = (desk: HTMLElement): number => desk.querySelector('.paper')?.clientWidth ?? 0;

const placeOf = (step: Element, desk: HTMLElement): { readonly x: number; readonly y: number; readonly isInView: boolean } => {
  const [inner, outer] = [step.getBoundingClientRect(), desk.getBoundingClientRect()];
  const [x, y] = [inner.left - outer.left, inner.top - outer.top];
  const [middle, centre] = [x + inner.width / 2, y + inner.height / 2];
  return { x, y, isInView: middle >= 0 && middle <= desk.clientWidth && centre >= 0 && centre <= desk.clientHeight };
};

/** The step somebody looks at: the first one in view. */
const stepInView = (desk: HTMLElement | null): Seen | undefined => {
  if (desk === null) return undefined;
  for (const cell of desk.querySelectorAll<SVGElement>('[data-cell]')) {
    const { x, y, isInView } = placeOf(cell, desk);
    if (isInView) return { step: String(cell.dataset['cell']), x, y, paper: paperWidth(desk), isAtTop: desk.scrollTop === 0 };
  }
  return undefined;
};

/** Brings that step back to its place, however the pages were laid out anew. */
const bringBack = (desk: HTMLElement, { step, x, y, paper, isAtTop }: Seen): void => {
  const cell = desk.querySelector(`[data-cell="${step}"]`);
  if (cell === null) return;
  if (!isAtTop) desk.scrollTop += placeOf(cell, desk).y - y;
  const now = placeOf(cell, desk);
  if (paper !== paperWidth(desk) || !now.isInView) desk.scrollLeft += now.x - x;
};

const toStart = (desk: HTMLElement, edge: number): void => {
  const margin = Number.parseFloat(getComputedStyle(desk).paddingLeft);
  desk.scrollLeft = startLeft({ window: desk.clientWidth, paper: paperWidth(desk), edge, margin });
};

/** The zoom that shows the first page whole, or as much of it as can be read. */
const fitting = (desk: HTMLElement, zoom: number): number => {
  const margins = 2 * Number.parseFloat(getComputedStyle(desk).paddingLeft);
  const page = desk.querySelector('.paper');
  if (page === null) return zoom;
  const window = { width: desk.clientWidth - margins, height: desk.clientHeight - margins };
  return fittingZoom(window, { width: page.clientWidth / zoom, height: page.clientHeight / zoom });
};

const NOWHERE: Room = { left: false, right: false, up: false, down: false };

/** Where the window can still go. It is asked again after every scroll, every change of the pages and of the window. */
const useRoom = (desk: RefObject<HTMLElement>, causes: readonly unknown[]): Room => {
  const [room, setRoom] = useState(NOWHERE);
  useEffect(() => {
    const element = desk.current;
    if (element === null) return undefined;
    const look = (): void => setRoom((last) => {
      const next = roomAround(element);
      return JSON.stringify(next) === JSON.stringify(last) ? last : next;
    });
    look();
    element.addEventListener('scroll', look);
    window.addEventListener('resize', look);
    return (): void => {
      element.removeEventListener('scroll', look);
      window.removeEventListener('resize', look);
    };
  }, causes);
  return room;
};

export interface Desk {
  readonly ref: RefObject<HTMLDivElement>;
  readonly zoom: number;
  readonly room: Room;
  readonly setZoom: (zoom: number) => void;
  readonly fit: () => void;
  /** Moves the window by half of itself: -1, 0 or 1 to the right and down. */
  readonly pan: (right: number, down: number) => void;
}

/** The window on the pages of a sheet. */
export const useDesk = (pages: readonly PaperPage[]): Desk => {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  // While the new pages are being drawn the old ones are still in the document, and tell which step somebody looks at.
  const before = useMemo(() => stepInView(ref.current), [pages, zoom]);
  const edge = pages[0]?.edge;

  useLayoutEffect(() => {
    const desk = ref.current;
    if (desk === null || edge === undefined) return;
    if (before === undefined) toStart(desk, edge);
    else bringBack(desk, before);
  }, [pages, zoom]);

  return {
    ref, zoom, setZoom, room: useRoom(ref, [pages, zoom]),
    fit: (): void => { if (ref.current !== null) setZoom(fitting(ref.current, zoom)); },
    pan: (right, down): void => { ref.current?.scrollBy({ left: (right * ref.current.clientWidth) / 2, top: (down * ref.current.clientHeight) / 2 }); },
  };
};
