import { useState } from 'preact/hooks';
import { goTo } from '../../router.js';
import { seriesBehind, useSaving, type Saving } from '../save/use-saving.js';
import { editorPage, listPage, type EditorRoute, type OpenDraft } from './open-draft.js';
import type { EditedAsana } from './panel.js';

export interface DraftSavingProps {
  readonly open: OpenDraft;
  readonly state: EditedAsana['state'];
  readonly route: EditorRoute;
}

export interface DraftSaving {
  /** The button as on the page of the asana, as long as nothing is changed. */
  readonly now: Saving;
  /** Opens the list for what was changed. */
  readonly save: () => void;
  /** Words that are half typed would be lost with a Save, so they are finished or given up first. */
  readonly isHeldByText: boolean;
  readonly forgetHold: () => void;
}

/** The sheet that the asana was opened from, which can be a series that has no copy yet. */
export const seriesOf = ({ sheet }: OpenDraft): string | undefined => sheet?.id ?? seriesBehind();

/** What Save does in the editor. */
export const useDraftSaving = ({ open, state, route }: DraftSavingProps): DraftSaving => {
  const [series] = useState(() => seriesOf(open));
  const [isHeld, setHeld] = useState(false);
  const isShownHere = open.sheet !== undefined || open.isAlone === true;
  const now = useSaving({
    id: open.session.source.id, source: isShownHere ? open.original : undefined, series, list: listPage(route), editor: editorPage(route),
  });
  const save = async (): Promise<void> => {
    setHeld(state.typed !== undefined);
    if (state.typed !== undefined) return;
    // The list takes the draft out of the store. When it is not there, the editor says why.
    if ((await open.session.save()).saving === 'saved') goTo(listPage(route));
  };
  return { now, save: () => void save(), isHeldByText: isHeld && state.typed !== undefined, forgetHold: () => setHeld(false) };
};
