import { useEffect, useRef, useState } from 'preact/hooks';

interface PageOver {
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly close: () => void;
}

/**
 * A page in the place of another one that has no address of its own, because what it shows is stored nowhere. It has an entry
 * in the history, so Back of the browser leads to the page below. After a reload that one is shown.
 */
export const usePageOver = (): PageOver => {
  const [isOpen, setOpen] = useState(false);
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (wasOpen.current !== isOpen) {
      wasOpen.current = isOpen;
      // The route stays the same, so nobody else moves the focus to the other title.
      document.querySelector<HTMLElement>('main h1')?.focus();
    }
    if (!isOpen) return undefined;
    const back = (): void => setOpen(false);
    window.addEventListener('popstate', back);
    return (): void => window.removeEventListener('popstate', back);
  }, [isOpen]);
  const open = (): void => {
    history.pushState({}, '');
    setOpen(true);
  };
  return { isOpen, open, close: () => history.back() };
};
