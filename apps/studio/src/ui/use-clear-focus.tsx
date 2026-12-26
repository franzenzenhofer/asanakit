import { useEffect } from 'preact/hooks';

/** The bar that lies over the page here, unless the element is in it. */
const barOver = (element: Element, across: number, down: number): DOMRect | undefined => {
  for (let one = document.elementFromPoint(across, down); one !== null; one = one.parentElement) {
    if (one.contains(element)) return undefined;
    if (['sticky', 'fixed'].includes(getComputedStyle(one).position)) return one.getBoundingClientRect();
  }
  return undefined;
};

/** How far the page has to go so that no bar lies over the element. Below zero it goes up. */
const wayOut = (element: Element): number => {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  const ends = [Math.max(top, 0) + 1, Math.min(bottom, window.innerHeight) - 1];
  const bar = ends.map((down) => barOver(element, (left + right) / 2, down)).find((one) => one !== undefined);
  if (bar === undefined) return 0;
  if (bar.top + bar.bottom < window.innerHeight) return top - bar.bottom;
  // What is higher than its room shows its beginning.
  return Math.min(bottom - bar.top, top);
};

/** The part of the page that scrolls with the element in it. */
const scrollerOf = (element: Element): Element => {
  for (let one = element.parentElement; one !== null; one = one.parentElement) {
    if (one.scrollHeight > one.clientHeight && ['auto', 'scroll'].includes(getComputedStyle(one).overflowY)) return one;
  }
  return document.documentElement;
};

/** Room for the ring, and some air. */
const RING = 8;

const uncover = ({ target }: FocusEvent): void => {
  if (!(target instanceof Element) || !target.matches(':focus-visible')) return;
  // The browser scrolls only after it has told of the focus.
  requestAnimationFrame(() => {
    const way = wayOut(target);
    if (way !== 0) scrollerOf(target).scrollBy({ top: way + Math.sign(way) * RING, behavior: 'instant' });
  });
};

/**
 * What gets the focus from the keyboard does not stay behind the dock or the bar of a screen. The browser keeps clear of
 * `scroll-padding`, but a bar with a message in it, or with text of twice the size, is higher than any number in a stylesheet.
 */
export const useClearFocus = (): void => {
  useEffect(() => {
    document.addEventListener('focusin', uncover);
    return (): void => document.removeEventListener('focusin', uncover);
  }, []);
};
