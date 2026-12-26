import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { ShareDialog } from '../share/share-dialog.js';
import { SheetPreview } from '../share/sheet-preview.js';
import { sheetLoader } from '../sheet/load-sheet.js';
import { useCloseDialog } from '../use-close-dialog.js';
import { useFollowed } from '../use-stored.js';
import type { BuilderRoute } from './builder-route.js';

/** Hands over what the store has, and not what is on the page: that is what Share has just put there. */
const StoredSheet = ({ id, onClose }: { readonly id: string; readonly onClose: () => void }): JSX.Element | null => {
  const { answer } = useFollowed(useMemo(() => sheetLoader(id), [id]));
  const sheet = answer && 'value' in answer ? answer.value : undefined;
  if (sheet === undefined) return null;
  return <ShareDialog name={sheet.reading.name} source={sheet.source} onClose={onClose}><SheetPreview reading={sheet.reading} /></ShareDialog>;
};

/** The share dialog over the builder. It stays on the page while it is shut, to know whether Back leads to the builder. */
export const BuilderShare = ({ page, id }: BuilderRoute): JSX.Element | null => {
  const isOpen = page === 'sheet-edit-share';
  const close = useCloseDialog({ isOpen, parent: { page: 'sheet-builder', id } });
  return isOpen ? <StoredSheet id={id} onClose={close} /> : null;
};
