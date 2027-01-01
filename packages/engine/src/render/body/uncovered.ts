/**
 * What comes forward where a scrap is left out.
 *
 * A limb that looks out in two places may be drawn in one of them only, because the other piece is a scrap. The parts behind it keep
 * clear of it there too, and that would be a hole in them with nothing in it. So what lies behind the scrap is drawn as if
 * the limb were not there.
 */
import type { Outline } from './convex.js';
import { discOf, hullAt, type OutlinesAt } from './parts.js';
import { type Island, overlap } from './remainder.js';

/** One convex shape round all that lies in an outline, and as far beyond it as `room`. */
export const shapeAround = ({ corners }: Outline, room: number): OutlinesAt =>
  hullAt(corners.map((centre) => discOf({ centre, radius: room })));

/** Only what goes on from something that is drawn: alone it would be a scrap itself. */
export const goingOn = (found: readonly Island[], drawn: readonly Island[]): Island[] =>
  found.filter(({ shore }) => drawn.some((island) => overlap(island.shore, shore)));
