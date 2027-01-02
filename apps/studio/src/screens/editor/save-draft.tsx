import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { completePose } from '../../engine/work.js';
import { SaveTo } from '../save/save-to.js';
import { useSaving, type Saving } from '../save/use-saving.js';
import { editorPage, listPage } from './open-draft.js';
import { seriesOf, type DraftSavingProps } from './use-draft-saving.js';

interface SaveDraftProps extends DraftSavingProps {
  /** The Save for an asana that nobody has changed. */
  readonly unchanged: Saving;
  readonly onClose: () => void;
  /** A draft was saved, and is an asana with this id now. */
  readonly onSaved: (id: string) => void;
}

const Changed = ({ open, state: { document, draft }, route, onClose, onSaved }: Omit<SaveDraftProps, 'unchanged'>): JSX.Element => {
  const [series] = useState(() => seriesOf(open));
  const view = useMemo(() => ({ pose: completePose(document) }), [document]);
  const saving = useSaving({ id: document.id, draft, series, list: listPage(route), editor: editorPage(route) });
  return <SaveTo view={view} origin="made-here" saving={saving} at={open.sheet?.at} onClose={onClose} onSaved={onSaved} />;
};

/** The list over the editor. It waits until the draft is stored, because a Save ends exactly that. */
export const SaveDraft = ({ unchanged, ...props }: SaveDraftProps): JSX.Element | null => {
  const { open, state: { document, isChanged, draft, saving }, onClose } = props;
  const view = useMemo(() => ({ pose: completePose(document) }), [document]);
  if (isChanged) return draft === undefined || saving !== 'saved' ? null : <Changed {...props} />;
  return <SaveTo view={view} origin={open.isMine ? 'made-here' : 'library'} saving={unchanged} onClose={onClose} onSaved={onClose} />;
};
