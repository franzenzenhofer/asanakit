import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { formatRoute, goBack } from '../../router.js';
import type { SessionState } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import { Toolbar } from '../../ui/toolbar.js';
import { UndoRedo } from '../work/undo-redo.js';
import { follow } from '../work/use-address.js';
import type { AsanaWork } from './open-work.js';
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
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly open: OpenAsanaWork | undefined;
  /** The one in the address. */
  readonly id: string;
  readonly isWide: boolean;
}

/** Stores everything and leaves. When that fails the editor stays and says why. An unchanged copy is stored nowhere, so then its original is shown. */
const useDone = (id: string): ((work: AsanaWork) => Promise<void>) => {
  const hasLeft = useRef(false);
  return async ({ session }) => {
    const { saving, stored } = await session.save();
    const storedAs = stored?.id ?? id;
    // Somebody may have gone elsewhere meanwhile, or tapped twice.
    if (saving === 'failed' || hasLeft.current || !follow(id, storedAs)) return;
    hasLeft.current = true;
    showEdited(storedAs);
  };
};

export const EditorHead = ({ title, open, id, isWide }: EditorHeadProps): JSX.Element => {
  const finish = useDone(id);
  const lead = <><h1 tabIndex={-1}>{title}</h1>{open && <From {...open} />}</>;
  return (
    <header class="editor-head">
      <Toolbar onBack={() => goBack({ page: 'asana', id })} {...(isWide ? { lead } : {})}>
        {open && <UndoRedo session={open.work.session} state={open.state} />}
        {open && <Button kind="primary" onClick={() => void finish(open.work)}>Done</Button>}
      </Toolbar>
      {!isWide && <div class="editor-title">{lead}</div>}
    </header>
  );
};
