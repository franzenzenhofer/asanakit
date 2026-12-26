import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button } from './button.js';

interface FileAreaProps {
  /** One or more files, when somebody chose or dropped some. */
  readonly onFiles: (files: readonly File[]) => void;
  readonly children: ComponentChildren;
}

const hasFiles = (event: DragEvent): boolean => event.dataTransfer?.types.includes('Files') ?? false;

/** A file counts wherever in the window it is dropped: beside the area the browser would open it and leave the Studio. */
const useDrop = (onFiles: FileAreaProps['onFiles']): boolean => {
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

/** The command that opens the file picker, and on a laptop the place to drop a file. */
export const FileArea = ({ onFiles, children }: FileAreaProps): JSX.Element => {
  const isOver = useDrop(onFiles);
  const picker = useRef<HTMLInputElement>(null);
  return (
    <div class="file-area" data-over={isOver}>
      <Button onClick={() => picker.current?.click()}>{children}</Button>
      <input
        ref={picker}
        type="file"
        hidden
        onChange={({ currentTarget }) => {
          const files = [...currentTarget.files ?? []];
          // So that the same file can be chosen again after it was changed.
          currentTarget.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
      <p class="file-drop">Or drop a file here</p>
    </div>
  );
};
