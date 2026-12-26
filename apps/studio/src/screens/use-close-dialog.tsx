import { useRef } from 'preact/hooks';
import { replaceRoute, type KnownRoute } from '../router.js';

interface DialogPage {
  /** Whether the address is the one of the dialog. */
  readonly isOpen: boolean;
  /** The page that the dialog lies over. */
  readonly parent: KnownRoute;
}

/** Closes a dialog that has an address. When that address was opened itself, its page is not behind it to go back to. */
export const useCloseDialog = ({ isOpen, parent }: DialogPage): (() => void) => {
  const hasPageBehind = useRef(false);
  if (!isOpen) hasPageBehind.current = true;
  return () => (hasPageBehind.current ? history.back() : replaceRoute(parent));
};
