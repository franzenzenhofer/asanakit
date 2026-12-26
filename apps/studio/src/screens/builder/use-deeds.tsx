import { useState } from 'preact/hooks';
import type { Session } from '../../store/session.js';
import type { Sheet } from './workbench.js';

/** What was done last, with the sheet as it was right after. */
export interface Deed {
  readonly text: string;
  readonly document: Sheet;
}

type Edit = (sheet: Sheet) => Sheet;

export interface Deeds {
  readonly deed: Deed | undefined;
  /** One step for undo, and a message about it that offers the undo. */
  readonly act: (edit: Edit, text: string) => void;
  /** The same message about a step for undo that was just made. */
  readonly tell: (text: string) => void;
}

export const useDeeds = (session: Session<'sheet'>): Deeds => {
  const [deed, setDeed] = useState<Deed>();
  const tell = (text: string): void => setDeed({ text, document: session.state.document });
  const act = (edit: Edit, text: string): void => {
    session.change(edit);
    tell(text);
  };
  return { deed, act, tell };
};
