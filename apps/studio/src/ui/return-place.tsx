/** Whoever comes back to a page finds it where it was left: scrolled as before, with the focus on what was opened. */
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

interface Place {
  readonly top: number;
  /** The address of the link that led away. */
  readonly opened: string | undefined;
}

/** By entry of the history, because one page can be in it several times. They last as long as the page is loaded. */
const places = new Map<string, Place>();

let shown = '';
let opened: string | undefined;

/** The name of the entry that is shown now. A new one gets it here. */
const entryName = (): string => {
  const { entry } = (history.state ?? {}) as { readonly entry?: string };
  if (entry !== undefined) return entry;
  const name = String(performance.timeOrigin + performance.now());
  history.replaceState({ entry: name }, '');
  return name;
};

/** Call it once, before `watchRoute`: the place is noted while the page that is left still stands there. */
export const watchPlaces = (): void => {
  // The browser would scroll too, but before the page is drawn, when there is nothing to scroll yet.
  history.scrollRestoration = 'manual';
  shown = entryName();
  // Safari gives a tapped link no focus, so the tap itself is what counts.
  document.addEventListener('click', ({ target }) => {
    opened = target instanceof Element ? target.closest('a')?.getAttribute('href') ?? undefined : undefined;
  }, true);
  window.addEventListener('hashchange', () => {
    places.set(shown, { top: window.scrollY, opened });
    opened = undefined;
    shown = entryName();
  });
};

const linkTo = (main: HTMLElement, address: string | undefined): HTMLElement | undefined =>
  [...main.querySelectorAll('a')].find((link) => link.getAttribute('href') === address);

/** What somebody does who wants to be elsewhere by now. */
const HANDS = ['pointerdown', 'wheel', 'keydown'] as const;

/** A list that is still being read is not long enough yet, so this goes on until the place is there or somebody moves. */
const comeBack = (main: HTMLElement, { top, opened: address }: Place): (() => void) => {
  const title = document.activeElement;
  const settle = (): void => {
    window.scrollTo(0, top);
    const link = linkTo(main, address);
    if (document.activeElement === title) link?.focus({ preventScroll: true });
    // A page can stand between two pixels.
    if (window.scrollY + 1 >= top && (address === undefined || link !== undefined)) stop();
  };
  const growth = new ResizeObserver(settle);
  const stop = (): void => {
    growth.disconnect();
    HANDS.forEach((hand) => window.removeEventListener(hand, stop));
  };
  growth.observe(main);
  HANDS.forEach((hand) => window.addEventListener(hand, stop, { passive: true }));
  settle();
  return stop;
};

/** After a change of the route: a new page starts at its title, one that was left before where it was left. */
export const useReturn = (main: RefObject<HTMLElement>, route: object): void => {
  const before = useRef(route);
  useLayoutEffect(() => {
    // The browser itself places the focus when a page loads; only a change of the route needs help.
    if (before.current === route || main.current === null) return undefined;
    before.current = route;
    // The page is the same one with another address, such as when a dialog has closed: the focus has gone back to what opened it, and stays there.
    if (main.current.contains(document.activeElement)) return undefined;
    main.current.querySelector('h1')?.focus({ preventScroll: true });
    const place = places.get(shown);
    if (place !== undefined) return comeBack(main.current, place);
    window.scrollTo(0, 0);
    return undefined;
  }, [route]);
};
