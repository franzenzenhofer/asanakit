import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { Button } from './button.js';

interface FileAreaProps {
  /** One or more files, when somebody chose some. */
  readonly onFiles: (files: readonly File[]) => void;
  /** Whether a file is over the window. The screen takes it with `useDrop`, wherever it falls. */
  readonly isOver: boolean;
  readonly children: ComponentChildren;
}

/** The command that opens the file picker, and on a laptop the place to drop a file. */
export const FileArea = ({ onFiles, isOver, children }: FileAreaProps): JSX.Element => {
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
