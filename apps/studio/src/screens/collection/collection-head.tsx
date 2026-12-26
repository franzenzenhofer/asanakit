import type { JSX, RefObject } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { formatRoute, goBack, goTo } from '../../router.js';
import type { SessionState } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import { Toolbar } from '../../ui/toolbar.js';
import { useWide } from '../../ui/use-wide.js';
import { NameField } from '../builder/name-field.js';
import { MakeOwn } from '../sheet/sheet-head.js';
import { UndoRedo } from '../work/undo-redo.js';
import { justBegun, openOwnCollection, type OpenCollection } from './open-collection.js';

export interface ShownCollection {
  readonly work: OpenCollection;
  /** As it is at this moment. */
  readonly state: SessionState<'collection'>;
}

/** Whose it is, and what it was made from. */
const Facts = ({ work: { stored, hasParent }, state: { document: { derivedFrom: [parent] = [] } } }: ShownCollection): JSX.Element => (
  <>
    {stored.origin === 'received' && <p class="sheet-fact">Shared with you</p>}
    {parent !== undefined && (hasParent
      ? <a class="page-link" href={formatRoute({ page: 'collection', id: parent.id })}>From {parent.name}</a>
      : <p class="sheet-fact">From {parent.name}</p>)}
  </>
);

const Commands = ({ work: { stored, editing }, state }: ShownCollection): JSX.Element => {
  const share = (): void => {
    // Somebody else gets this state, so it stays among the versions.
    void editing?.save();
    goTo({ page: 'collection-share', id: state.document.id });
  };
  return (
    <>
      {editing === undefined ? <MakeOwn kind="collection" source={stored} open={openOwnCollection} /> : <UndoRedo session={editing} state={state} />}
      <Button kind={editing === undefined ? 'secondary' : 'quiet'} onClick={share} disabled={(state.document.items ?? []).length === 0}>Share</Button>
    </>
  );
};

interface CollectionHeadProps {
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly shown: ShownCollection | undefined;
}

interface Naming {
  readonly isNaming: boolean;
  readonly toggle: () => void;
}

/** Whether the field for the name is open. It is from the start for a collection that was just made. */
const useNaming = (work: OpenCollection | undefined): Naming => {
  /** For one collection: a link can lead from this one to another. */
  const [choice, setChoice] = useState<{ readonly of: OpenCollection; readonly isNaming: boolean }>();
  if (work?.editing === undefined) return { isNaming: false, toggle: () => undefined };
  const isNaming = choice?.of === work ? choice.isNaming : justBegun.value === work.stored.id;
  const toggle = (): void => {
    justBegun.value = undefined;
    setChoice({ of: work, isNaming: !isNaming });
  };
  return { isNaming, toggle };
};

interface LeadProps extends CollectionHeadProps {
  readonly naming: Naming;
  /** Holds the button that opens the field. It stays when the field opens, so the focus has a place to go back to. */
  readonly about: RefObject<HTMLDivElement>;
}

/** The name with what is beside it. */
const Lead = ({ title, shown, naming: { isNaming, toggle }, about }: LeadProps): JSX.Element => (
  <>
    <h1 tabIndex={-1}>{title}</h1>
    <div ref={about} class="builder-about">
      {shown?.work.editing && <Button kind="link" onClick={toggle}>{isNaming ? 'Done' : 'Rename'}</Button>}
      {shown && <Facts {...shown} />}
    </div>
  </>
);

/** Back and the commands, and the name with its field. */
export const CollectionHead = ({ title, shown }: CollectionHeadProps): JSX.Element => {
  const about = useRef<HTMLDivElement>(null);
  const naming = useNaming(shown?.work);
  const session = shown?.work.editing;
  const isWide = useWide();
  const shut = (): void => {
    about.current?.querySelector('button')?.focus();
    naming.toggle();
  };
  const lead = <Lead title={title} shown={shown} naming={naming} about={about} />;
  return (
    <header class="sheet-head">
      <Toolbar onBack={() => goBack({ page: 'my-work' })} {...(isWide ? { lead } : {})}>{shown && <Commands {...shown} />}</Toolbar>
      {!isWide && lead}
      {session && naming.isNaming && (
        <div class="builder-name">
          <NameField label="Name of this collection" name={title} session={session} rename={(collection, name) => ({ ...collection, name })} onEnter={shut} startsHere />
        </div>
      )}
    </header>
  );
};
