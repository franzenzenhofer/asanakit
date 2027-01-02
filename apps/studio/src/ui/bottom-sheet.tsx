import type { ComponentChildren, JSX } from 'preact';
import { useId, useRef } from 'preact/hooks';
import { IconButton } from './icon-button.js';
import { useKeyboard } from './use-keyboard.js';
import { useModal } from './use-modal.js';

interface BottomSheetProps {
  readonly title: string;
  /** Close, a tap beside it, Escape and Back all end here. What was not confirmed is dropped. */
  readonly onClose: () => void;
  readonly children: ComponentChildren;
  /** Its main button, always in view, and what there is to say about it. */
  readonly foot?: ComponentChildren;
}

/** A few choices over the page they belong to. It stands on the lower edge, or on the keyboard, and what is longer scrolls inside it. */
export const BottomSheet = ({ title, onClose, children, foot }: BottomSheetProps): JSX.Element => {
  const { dialog, heading, close } = useModal(onClose);
  const titleId = useId();
  const { isOpen, covers } = useKeyboard();
  // Who marks a text and lets go beside the sheet does not want to close it.
  const beganBeside = useRef(false);
  const isBeside = ({ target }: Event): boolean => target === dialog.current;
  return (
    <dialog
      ref={dialog}
      class="bottom-sheet"
      aria-labelledby={titleId}
      data-typing={isOpen}
      style={{ '--covered': `${covers}px` }}
      onPointerDown={(event) => { beganBeside.current = isBeside(event); }}
      onClick={(event) => { if (beganBeside.current && isBeside(event)) close(); }}
    >
      <header class="over-title">
        <IconButton icon="close" label="Close" onClick={close} />
        <h2 ref={heading} id={titleId} tabIndex={-1}>{title}</h2>
      </header>
      <div class="over-body">{children}</div>
      {foot !== undefined && <footer class="over-foot">{foot}</footer>}
    </dialog>
  );
};
