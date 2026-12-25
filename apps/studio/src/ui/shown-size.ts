import type { Size } from '../engine/render.js';

/** What the browser says about the place of a figure. */
export interface PlaceOnScreen extends Size {
  readonly isNear: boolean;
}

/**
 * How far beyond the edge of the screen a figure is drawn: half a screen above and below. So a finger that scrolls finds
 * the next rows drawn, and opening the library draws no more than a screen and a half of it.
 */
export const NEAR = '50% 0px';

/** The size to draw in, or undefined when nobody would see it. `before` stays when nothing has changed. */
export const shownSize = (before: Size | undefined, { isNear, width, height }: PlaceOnScreen): Size | undefined => {
  const size = { width: Math.floor(width), height: Math.floor(height) };
  if (!isNear || size.width === 0 || size.height === 0) return undefined;
  return before?.width === size.width && before.height === size.height ? before : size;
};
