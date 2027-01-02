import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useId } from 'preact/hooks';
import { IconButton } from './icon-button.js';
import { TopBar } from './top-bar.js';
import { useModal } from './use-modal.js';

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

/** A link to the page below the dialog changes no address, so nothing but this would take the dialog away. */
const leadsToPageBelow = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('.top-bar a')?.getAttribute('href') === location.hash;

/** A screen of its own, with the bar that every screen has. */
export const Dialog = ({ title, onClose, children, commands, commandsPlace }: DialogProps): JSX.Element => {
  const { dialog, heading, close } = useModal(onClose);
  const titleId = useId();
  return (
    <dialog ref={dialog} class="dialog" aria-labelledby={titleId}>
      <div onClick={({ target }) => { if (leadsToPageBelow(target)) close(); }}><TopBar /></div>
      <header class="dialog-title">
        <h2 ref={heading} id={titleId} tabIndex={-1}>{title}</h2>
        <IconButton icon="close" label="Close" onClick={close} />
      </header>
      <div class="dialog-body">{children}</div>
      {commands !== undefined && <footer {...(commandsPlace && { ref: commandsPlace, tabIndex: -1 })} class="dialog-commands">{commands}</footer>}
    </dialog>
  );
};
