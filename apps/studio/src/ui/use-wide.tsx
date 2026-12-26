import { useEffect, useState } from 'preact/hooks';

/** The width from which the design is the one of a laptop, asked of the style sheet, which has it from the tokens. */
const askWidth = (): MediaQueryList =>
  matchMedia(`(min-width: ${getComputedStyle(document.documentElement).getPropertyValue('--bp-laptop').trim()})`);

/**
 * Whether the window has the width of a laptop. For a screen that shows other things there and not only another
 * arrangement: what differs in looks alone is said in the style sheets.
 */
export const useWide = (): boolean => {
  const [query] = useState(askWidth);
  const [isWide, setWide] = useState(query.matches);
  useEffect(() => {
    const follow = (): void => setWide(query.matches);
    query.addEventListener('change', follow);
    return (): void => query.removeEventListener('change', follow);
  }, [query]);
  return isWide;
};
