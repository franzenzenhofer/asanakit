import type { ComponentChildren, JSX } from 'preact';
import { formatRoute } from '../../router.js';
import type { SessionState } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import { Toolbar } from '../../ui/toolbar.js';
import { changedId, FirstChange, isUntouched } from '../work/first-change.js';
import { UndoRedo } from '../work/undo-redo.js';
import { useLeaving } from '../work/use-leaving.js';
import type { AsanaWork } from './open-work.js';
import type { EditedAsana } from './panel.js';

export interface OpenAsanaWork {
  readonly work: AsanaWork;
  readonly state: SessionState<'pose'>;
}

/** What it was made from. That leads to the whole trail, and a copy that is not stored yet has no page for it. */
const From = ({ work: { session: { base } }, state, state: { document, stored } }: OpenAsanaWork): JSX.Element | null => {
  if (isUntouched(state)) return <FirstChange />;
  // A variation does not always name its base in the trail.
  const parent = document.derivedFrom?.[0] ?? base;
  if (parent === undefined) return null;
  if (stored === undefined) return <p class="editor-from">From {parent.name}</p>;
  return <a class="page-link" href={formatRoute({ page: 'asana-origin', id: stored.id })}>From {parent.name}</a>;
};

interface EditorHeadProps {
  readonly title: string;
  readonly open: OpenAsanaWork | undefined;
  /** The one in the address. */
  readonly id: string;
  readonly isWide: boolean;
}

interface EditorBarProps {
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  /** What stands beside the title. */
  readonly about?: ComponentChildren;
  /** Undefined until the asana is open. */
  readonly open?: EditedAsana | undefined;
  readonly isWide: boolean;
  readonly onBack: () => void;
  readonly onDone?: () => void;
}

/** Back, Undo, Redo and Done, and the name of the asana. */
export const EditorBar = ({ title, about, open, isWide, onBack, onDone }: EditorBarProps): JSX.Element => {
  const lead = <><h1 tabIndex={-1}>{title}</h1>{about}</>;
  return (
    <header class="editor-head">
      <Toolbar onBack={onBack} {...(isWide ? { lead } : {})}>
        {open && <UndoRedo {...open} />}
        {open && onDone && <Button kind="primary" onClick={onDone}>Done</Button>}
      </Toolbar>
      {!isWide && <div class="editor-title">{lead}</div>}
    </header>
  );
};

export const EditorHead = ({ title, open, id, isWide }: EditorHeadProps): JSX.Element => {
  const { done, back } = useLeaving({ kind: 'pose', id, work: open?.work.session, changedAs: changedId(open?.state), parent: { page: 'asana', id } });
  return (
    <EditorBar
      title={title}
      about={open && <From {...open} />}
      open={open && { session: open.work.session, state: open.state }}
      isWide={isWide}
      onBack={back}
      onDone={done}
    />
  );
};
