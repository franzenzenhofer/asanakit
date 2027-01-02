import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { goTo, type KnownRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { Toolbar } from '../../ui/toolbar.js';
import { Facts } from '../sheet/sheet-head.js';
import { changedId, FirstChange, isUntouched } from '../work/first-change.js';
import { UndoRedo } from '../work/undo-redo.js';
import { follow } from '../work/use-address.js';
import { useLeaving } from '../work/use-leaving.js';
import { NameField } from './name-field.js';
import type { OpenWork, Workbench } from './workbench.js';

/**
 * Opens the pages of the sheet at the address `id`, or the dialog that shares it. Both take the sheet from the store, so the
 * last change goes there first. When that fails the builder stays and says why. A copy that nobody has changed is stored
 * nowhere: then it is about its original.
 */
const showStored = async (bench: Workbench, { page, id }: Extract<KnownRoute, { readonly page: 'sheet-print' | 'sheet-edit-share' }>): Promise<void> => {
  const { saving, stored } = await bench.save();
  if (saving === 'failed') return;
  const storedAs = stored?.id ?? id;
  // Somebody may have gone elsewhere meanwhile.
  if (follow(id, storedAs)) goTo({ page, id: storedAs });
};

interface CommandsProps {
  readonly work: OpenWork;
  readonly id: string;
  readonly isWide: boolean;
}

const Commands = ({ work: { bench, state }, id, isWide }: CommandsProps): JSX.Element => (
  <>
    <UndoRedo session={bench.session} state={state} />
    <Button kind={isWide ? 'primary' : 'quiet'} onClick={() => void showStored(bench, { page: 'sheet-print', id })}>Preview</Button>
    <Button kind="quiet" onClick={() => void showStored(bench, { page: 'sheet-edit-share', id })}>Share</Button>
  </>
);

interface Renaming {
  readonly isOpen: boolean;
  readonly toggle: () => void;
}

/** Whose sheet it is. A series of the Library says that it stays, and from the first change on that this is the copy. */
const Whose = ({ bench: { series }, state, state: { document, stored } }: OpenWork): JSX.Element => {
  if (isUntouched(state)) return series === undefined ? <FirstChange /> : <p class="first-change">A series of the Library. It stays as it is.</p>;
  return (
    <>
      {series !== undefined && <p class="sheet-fact">This is your copy.</p>}
      <Facts origin="made-here" from={document.derivedFrom?.[0]} id={stored?.id} />
    </>
  );
};

/** Beside the title. The button stays when the field opens, so the focus has a place to go back to. */
const About = ({ work, renaming: { isOpen, toggle } }: { readonly work: OpenWork; readonly renaming: Renaming }): JSX.Element => (
  <>
    <Button kind="link" onClick={toggle}>{isOpen ? 'Done' : 'Rename'}</Button>
    <Whose {...work} />
  </>
);

interface BuilderHeadProps {
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly work: OpenWork | undefined;
  /** The one in the address. */
  readonly id: string;
  readonly isWide: boolean;
}

/** Back, Undo, Redo, Preview and Share, and the name of the sheet with its field. */
export const BuilderHead = ({ title, work, id, isWide }: BuilderHeadProps): JSX.Element => {
  const [choice, setChoice] = useState<boolean>();
  const about = useRef<HTMLDivElement>(null);
  const isOpen = work !== undefined && (choice ?? work.bench.isBlank);
  const toggle = (): void => setChoice(!isOpen);
  const { back } = useLeaving({ kind: 'sheet', id, work: work?.bench, changedAs: changedId(work?.state), parent: { page: 'home' } });
  const lead = (
    <>
      <h1 tabIndex={-1}>{title}</h1>
      <div ref={about} class="builder-about">{work && <About work={work} renaming={{ isOpen, toggle }} />}</div>
    </>
  );
  const shut = (): void => {
    about.current?.querySelector('button')?.focus();
    toggle();
  };
  return (
    <header class="sheet-head">
      <Toolbar onBack={back} {...(isWide ? { lead } : {})}>{work && <Commands work={work} id={id} isWide={isWide} />}</Toolbar>
      {!isWide && lead}
      {isOpen && (
        <div class="builder-name">
          <NameField label="Name of this sheet" name={title} session={work.bench.session} rename={(sheet, name) => ({ ...sheet, name })} onEnter={shut} />
        </div>
      )}
    </header>
  );
};
