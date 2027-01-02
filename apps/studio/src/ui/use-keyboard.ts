import { useEffect, useState } from 'preact/hooks';

/** No bar of a browser is as high as this, and every keyboard is higher. */
const LEAST = 150;

export interface Keyboard {
  readonly isOpen: boolean;
  /** In pixels from the lower edge. Where the window gets smaller instead, as on Android, that is nothing. */
  readonly covers: number;
}

export const NO_KEYBOARD: Keyboard = { isOpen: false, covers: 0 };

interface Measured {
  /** What is seen of the page. Not every browser says it. */
  readonly view: Pick<VisualViewport, 'height' | 'offsetTop' | 'scale'> | null;
  readonly windowHeight: number;
  /** How high the view was before. A window can only be found small by that. */
  readonly tallest: number;
}

/** A page that somebody has enlarged shows less of itself too, and that is no keyboard. */
export const keyboardOf = ({ view, windowHeight, tallest }: Measured): Keyboard => {
  if (view === null || view.scale !== 1) return NO_KEYBOARD;
  return { isOpen: tallest - view.height > LEAST, covers: Math.max(0, Math.round(windowHeight - view.height - view.offsetTop)) };
};

/** Whether somebody types on the glass, and what that leaves of the window. */
export const useKeyboard = (): Keyboard => {
  const [keyboard, setKeyboard] = useState(NO_KEYBOARD);
  useEffect((): (() => void) | undefined => {
    const view = window.visualViewport;
    if (view === null || !matchMedia('(pointer: coarse)').matches) return undefined;
    const tallest = view.height;
    const look = (): void => setKeyboard(keyboardOf({ view, windowHeight: window.innerHeight, tallest }));
    const end = new AbortController();
    view.addEventListener('resize', look, { signal: end.signal });
    view.addEventListener('scroll', look, { signal: end.signal });
    return (): void => end.abort();
  }, []);
  return keyboard;
};
