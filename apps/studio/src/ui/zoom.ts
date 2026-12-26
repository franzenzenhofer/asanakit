/** How large a page is shown and where it stands in its window. 1 is the size at which its smallest letters can be read. */
const STEPS = [1, 1.25, 1.5, 2, 3];

export const largerZoom = (zoom: number): number => STEPS.find((step) => step > zoom) ?? zoom;

export const smallerZoom = (zoom: number): number => STEPS.findLast((step) => step < zoom) ?? zoom;

interface Size {
  readonly width: number;
  readonly height: number;
}

/** The whole page in the window. Where its letters would get too small for that, they stay readable and the page scrolls. */
export const fittingZoom = (window: Size, page: Size): number => Math.max(1, Math.min(window.width / page.width, window.height / page.height));

interface Across {
  readonly window: number;
  readonly paper: number;
  /** The empty edge at each side of the paper, as a share of its width. */
  readonly edge: number;
  /** Between the paper and the window, and at least between the window and what is written. */
  readonly margin: number;
}

/** How far a window is scrolled at the start: only empty paper is out of view, or else the ends of the lines and not their beginnings. */
export const startLeft = ({ window, paper, edge, margin }: Across): number =>
  Math.min((paper + 2 * margin - window) / 2, edge * paper);

type Scrolled = Pick<HTMLElement, 'scrollLeft' | 'scrollTop' | 'scrollWidth' | 'scrollHeight' | 'clientWidth' | 'clientHeight'>;

export interface Room {
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly down: boolean;
}

const isMore = (pixels: number): boolean => pixels >= 1;

/** Where there is more to see. */
export const roomAround = (window: Scrolled): Room => ({
  left: isMore(window.scrollLeft),
  right: isMore(window.scrollWidth - window.clientWidth - window.scrollLeft),
  up: isMore(window.scrollTop),
  down: isMore(window.scrollHeight - window.clientHeight - window.scrollTop),
});
