import type { JSX } from 'preact';
import { looksAlongFloor, type FigureView } from '../engine/render.js';

/** In pixels, and longer than any window is wide: what is too much is cut off, so that the hand is the same at every width. */
const LENGTH = 5200;
const STEP = 40;

/** Never further from the line than a hand that wants it straight. */
const heightAt = (index: number): string => (4 + Math.sin(index * 2.3) * 0.6 + Math.sin(index * 0.9) * 0.5).toFixed(1);

const WAY = `M${Array.from({ length: LENGTH / STEP + 1 }, (_, index) => `${index * STEP} ${heightAt(index)}`).join('L')}`;

/** The ground of a figure, from edge to edge of the window. It parts what stands above it from what follows, and nothing else does. */
export const Ground = (): JSX.Element => <svg class="ground" aria-hidden="true"><path d={WAY} /></svg>;

/** The ground below this figure, or below its empty place. None for one that is seen from above: that lies on its mat. */
export const GroundUnder = ({ view }: { readonly view: FigureView | undefined }): JSX.Element | null =>
  (view === undefined || looksAlongFloor(view) ? <Ground /> : null);
