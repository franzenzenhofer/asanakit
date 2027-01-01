import type { JSX } from 'preact';

const WIDTH = 1200;
const STEP = 50;

/** Never further from the line than a hand that wants it straight. */
const heightAt = (index: number): string => (3 + Math.sin(index * 2.3) * 0.5 + Math.sin(index * 0.9) * 0.45).toFixed(2);

const WAY = `M${Array.from({ length: WIDTH / STEP + 1 }, (_, index) => `${index * STEP} ${heightAt(index)}`).join('L')}`;

/** The ground of a figure, from edge to edge of the window. It parts what stands above it from what follows, and nothing else does. */
export const Ground = (): JSX.Element => (
  <svg class="ground" viewBox={`0 0 ${WIDTH} 6`} preserveAspectRatio="none" aria-hidden="true">
    <path d={WAY} />
  </svg>
);
