import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

interface Modal {
  readonly dialog: RefObject<HTMLDialogElement>;
  readonly heading: RefObject<HTMLHeadingElement>;
  readonly close: () => void;
}

/**
 * Open while it is on the page. The browser keeps the rest of the page out of reach, closes on Escape and gives the
 * focus back to what had it. It does the last in `close()`, so a dialog that is taken off the page closes first.
 */
export const useModal = (onClose: () => void): Modal => {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const report = useRef(onClose);
  report.current = onClose;

  useLayoutEffect((): (() => void) | undefined => {
    const element = dialog.current;
    if (element === null) return undefined;
    const onPage = new AbortController();
    element.addEventListener('close', () => report.current(), { signal: onPage.signal });
    element.showModal();
    // The browser would start on Close, and a second Enter would shut what the first one opened.
    heading.current?.focus();
    return () => {
      onPage.abort();
      element.close();
    };
  }, []);

  return { dialog, heading, close: () => dialog.current?.close() };
};
