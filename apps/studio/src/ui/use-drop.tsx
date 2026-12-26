import { useLayoutEffect, useRef, useState } from 'preact/hooks';

const hasFiles = (event: DragEvent): boolean => event.dataTransfer?.types.includes('Files') ?? false;

/**
 * Takes files that are dropped anywhere in the window, for as long as the screen that calls it is shown: without it the browser
 * would open a file itself and leave the Studio. Tells whether one is over the window.
 */
export const useDrop = (onFiles: (files: readonly File[]) => void): boolean => {
  const [isOver, setOver] = useState(false);
  const report = useRef(onFiles);
  report.current = onFiles;
  // Together with the page and not after its first paint, or the browser would open a file that is dropped in between.
  useLayoutEffect((): (() => void) => {
    const onPage = new AbortController();
    const listen = (name: 'dragover' | 'dragleave' | 'drop', act: (event: DragEvent) => void): void =>
      window.addEventListener(name, (event) => { if (hasFiles(event)) act(event); }, { signal: onPage.signal });
    listen('dragover', (event) => {
      event.preventDefault();
      setOver(true);
    });
    // Only on the way out of the window nothing comes next.
    listen('dragleave', ({ relatedTarget }) => { if (relatedTarget === null) setOver(false); });
    listen('drop', (event) => {
      event.preventDefault();
      setOver(false);
      report.current([...event.dataTransfer?.files ?? []]);
    });
    return () => onPage.abort();
  }, []);
  return isOver;
};
