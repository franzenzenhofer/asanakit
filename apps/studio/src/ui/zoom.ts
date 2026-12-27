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
  /** Around the paper on the desk. */
  readonly margin: number;
}

/**
 * How far a window is scrolled at the start. When it has room for whole lines, they stand in its middle, however little is left
 * beside them, because the rounds of a section are at their end. Otherwise they begin with a margin, and their ends are out of view.
 */
export const startLeft = ({ window, paper, edge, margin }: Across): number => {
  const line = paper * (1 - 2 * edge);
  return line <= window ? (paper + 2 * margin - window) / 2 : edge * paper;
};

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
