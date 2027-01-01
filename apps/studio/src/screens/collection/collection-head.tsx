import type { JSX, RefObject } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { SessionState } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import { Toolbar } from '../../ui/toolbar.js';
import { useWide } from '../../ui/use-wide.js';
import { NameField } from '../builder/name-field.js';
import { changedId, FirstChange, isUntouched } from '../work/first-change.js';
import { UndoRedo } from '../work/undo-redo.js';
import { useLeaving } from '../work/use-leaving.js';
import { CollectionSource } from './collection-source.js';
import { justBegun, type OpenCollection } from './open-collection.js';

export interface ChangedCollection {
  readonly work: OpenCollection;
  /** As it is at this moment. */
  readonly state: SessionState<'collection'>;
}

interface CollectionHeadProps {
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  /** Undefined until the collection is open. */
  readonly open: ChangedCollection | undefined;
  /** The one in the address. */
  readonly id: string;
}

interface Naming {
  readonly isNaming: boolean;
  readonly toggle: () => void;
}

/** Whether the field for the name is open. It is from the start for a collection that was just made. */
const useNaming = (open: ChangedCollection | undefined): Naming => {
  /** For one collection: a link can lead from this one to another. */
  const [choice, setChoice] = useState<{ readonly of: OpenCollection; readonly isNaming: boolean }>();
  if (open === undefined) return { isNaming: false, toggle: () => undefined };
  const { work, state: { document } } = open;
  const isNaming = choice?.of === work ? choice.isNaming : justBegun.value === document.id;
  const toggle = (): void => {
    justBegun.value = undefined;
    setChoice({ of: work, isNaming: !isNaming });
  };
  return { isNaming, toggle };
};

interface LeadProps extends Omit<CollectionHeadProps, 'id'> {
  readonly naming: Naming;
  /** Holds the button that opens the field. It stays when the field opens, so the focus has a place to go back to. */
  readonly about: RefObject<HTMLDivElement>;
}

/** The name with what is beside it. */
const Lead = ({ title, open, naming: { isNaming, toggle }, about }: LeadProps): JSX.Element => (
  <>
    <h1 tabIndex={-1}>{title}</h1>
    <div ref={about} class="builder-about">
      {open && <Button kind="link" onClick={toggle}>{isNaming ? 'Close name' : 'Rename'}</Button>}
      {open && (isUntouched(open.state) ? <FirstChange /> : <CollectionSource document={open.state.document} hasParent={open.work.hasParent} />)}
    </div>
  </>
);

/** Back, Undo, Redo and Done, and the name with its field. */
export const CollectionHead = ({ title, open, id }: CollectionHeadProps): JSX.Element => {
  const about = useRef<HTMLDivElement>(null);
  const naming = useNaming(open);
  const session = open?.work.session;
  const { done, back } = useLeaving({ kind: 'collection', id, work: session, changedAs: changedId(open?.state), parent: { page: 'my-work' } });
  const isWide = useWide();
  const shut = (): void => {
    about.current?.querySelector('button')?.focus();
    naming.toggle();
  };
  const lead = <Lead title={title} open={open} naming={naming} about={about} />;
  return (
    <header class="sheet-head">
      <Toolbar onBack={back} {...(isWide ? { lead } : {})}>
        {open && <UndoRedo session={open.work.session} state={open.state} />}
        {open && <Button onClick={done}>Done</Button>}
      </Toolbar>
      {!isWide && lead}
      {session && naming.isNaming && (
        <div class="builder-name">
          <NameField label="Name of this collection" name={title} session={session} rename={(collection, name) => ({ ...collection, name })} onEnter={shut} startsHere />
        </div>
      )}
    </header>
  );
};
