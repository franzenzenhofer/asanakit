import type { ComponentChildren, JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { formatRoute, goBack } from '../../router.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import type { SessionState } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { Toolbar } from '../../ui/toolbar.js';
import { NotOpened } from '../sheet/not-opened.js';
import { justMade } from '../sheet/use-make-own.js';
import { UndoRedo } from '../work/undo-redo.js';
import { follow } from '../work/use-address.js';
import { EverywhereDialog } from './everywhere.js';
import type { AsanaWork } from './open-work.js';
import type { EditedAsana } from './panel.js';
import { spreadOf, type Spread } from './spread.js';
import { showEdited } from './way.js';

export interface OpenAsanaWork {
  readonly work: AsanaWork;
  readonly state: SessionState<'pose'>;
}

/** What it was made from. That leads to the whole trail, and a copy that is not stored yet has no page for it. */
const From = ({ work: { session: { base } }, state: { document, stored } }: OpenAsanaWork): JSX.Element | null => {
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

interface Finishing {
  readonly finish: (work: AsanaWork) => Promise<void>;
  /** The sheets that somebody is asked about before the editor goes, or why nobody knows them. */
  readonly asked: Answer<Spread> | undefined;
  /** Shows the asana that is stored now. */
  readonly leave: (storedAs: string) => void;
}

/**
 * Stores everything, asks about the sheets that show the asana, and leaves. When it cannot be stored the editor stays and says why.
 * An unchanged copy is stored nowhere, so then its original is shown.
 */
const useDone = (id: string): Finishing => {
  const [asked, setAsked] = useState<Answer<Spread>>();
  const hasLeft = useRef(false);
  const leave = (storedAs: string): void => {
    // Somebody may have gone elsewhere meanwhile, or tapped twice.
    if (hasLeft.current || !follow(id, storedAs)) return;
    hasLeft.current = true;
    // From now on it is an asana like the others, with sheets of its own.
    if (justMade.value === storedAs) justMade.value = undefined;
    showEdited(storedAs);
  };
  const finish = async (work: AsanaWork): Promise<void> => {
    const { saving, stored } = await work.session.save();
    if (saving === 'failed') return;
    if (stored === undefined) return leave(id);
    const spread = await answerFrom(() => spreadOf(work, stored));
    return 'value' in spread && spread.value.changes.length === 0 ? leave(stored.id) : setAsked(spread);
  };
  return { finish, asked, leave };
};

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
  const { finish, asked, leave } = useDone(id);
  return (
    <>
      <EditorBar
        title={title}
        about={open && <From {...open} />}
        open={open && { session: open.work.session, state: open.state }}
        isWide={isWide}
        onBack={() => goBack({ page: 'asana', id })}
        onDone={() => open && void finish(open.work)}
      />
      {asked && 'value' in asked && <EverywhereDialog spread={asked.value} onClose={() => leave(asked.value.asana.id)} />}
      {asked && 'fault' in asked && open && (
        <Dialog title="Sheets with this asana" onClose={() => leave(open.state.stored?.id ?? id)}>
          <NotOpened fault={asked.fault} onRetry={() => void finish(open.work)} />
        </Dialog>
      )}
    </>
  );
};
