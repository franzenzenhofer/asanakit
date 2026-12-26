import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
import { IconButton } from './icon-button.js';

interface DialogProps {
  readonly title: string;
  /** Called when Escape or Close has closed the dialog. Take it off the page then. */
  readonly onClose: () => void;
  readonly children: ComponentChildren;
  /** The buttons at the end, always in view. */
  readonly commands?: ComponentChildren;
  /** Where these buttons are, for a `Skip` that leads to them past a long list. */
  readonly commandsPlace?: RefObject<HTMLElement>;
}

/**
 * Open while it is on the page. The browser keeps the rest of the page out of reach, closes on Escape and gives the
 * focus back to what had it. It does the last in `close()`, so a dialog that is taken off the page closes first.
 */
export const Dialog = ({ title, onClose, children, commands, commandsPlace }: DialogProps): JSX.Element => {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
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

  return (
    <dialog ref={dialog} class="dialog" aria-labelledby={titleId}>
      <header class="dialog-title">
        <h2 ref={heading} id={titleId} tabIndex={-1}>{title}</h2>
        <IconButton icon="close" label="Close" onClick={() => dialog.current?.close()} />
      </header>
      <div class="dialog-body">{children}</div>
      {commands !== undefined && <footer {...(commandsPlace && { ref: commandsPlace, tabIndex: -1 })} class="dialog-commands">{commands}</footer>}
    </dialog>
  );
};
