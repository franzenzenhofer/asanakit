/** Whether a finger on a figure that stands on a page turns the figure or scrolls the page. */
import type { ScreenPoint } from './pick.js';

export interface Swipe {
  readonly press: (start: ScreenPoint) => void;
  /** Once it does, it goes on doing so until the next finger goes down. */
  readonly turns: (now: ScreenPoint) => boolean;
}

/**
 * In pixels. A browser decides only after some way that a finger scrolls the page, and until then the page hears of every
 * step. Without waiting, each scroll that begins on the figure would tilt it first.
 */
const FAR_ENOUGH = 6;

export const createSwipe = (): Swipe => {
  let start: ScreenPoint = { x: 0, y: 0 };
  let isTurning = false;
  return {
    press: (at): void => {
      start = at;
      isTurning = false;
    },
    turns: ({ x, y }): boolean => {
      const sideways = Math.abs(x - start.x);
      isTurning ||= sideways >= FAR_ENOUGH && sideways > Math.abs(y - start.y);
      return isTurning;
    },
  };
};
