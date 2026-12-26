import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { goBack, goTo } from '../../router.js';
import type { SessionState } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import { Toolbar } from '../../ui/toolbar.js';
import { Facts } from '../sheet/sheet-head.js';
import { NameField } from './name-field.js';
import type { Workbench } from './workbench.js';

export interface OpenWork {
  readonly bench: Workbench;
  readonly state: SessionState<'sheet'>;
}

/** An unchanged copy is stored nowhere, so its pages are those of the sheet at the address. */
const printedId = ({ document, stored, saving }: OpenWork['state'], id: string): string =>
  (stored === undefined && saving === 'saved' ? id : document.id);

interface CommandsProps {
  readonly work: OpenWork;
  readonly id: string;
  readonly isWide: boolean;
}

const Commands = ({ work: { bench: { session }, state }, id, isWide }: CommandsProps): JSX.Element => (
  <>
    <Button kind="quiet" atLimit={!state.canUndo} onClick={() => session.undo()}>Undo</Button>
    <Button kind="quiet" atLimit={!state.canRedo} onClick={() => session.redo()}>Redo</Button>
    <Button kind={isWide ? 'primary' : 'quiet'} onClick={() => goTo({ page: 'sheet-print', id: printedId(state, id) })}>Preview</Button>
  </>
);

interface Renaming {
  readonly isOpen: boolean;
  readonly toggle: () => void;
}

/** Beside the title. The button stays when the field opens, so the focus has a place to go back to. */
const About = ({ work: { bench, state: { document } }, renaming: { isOpen, toggle } }: { readonly work: OpenWork; readonly renaming: Renaming }): JSX.Element => (
  <>
    <Button kind="link" onClick={toggle}>{isOpen ? 'Done' : 'Rename'}</Button>
    <Facts origin="made-here" from={document.derivedFrom?.[0]} hasParent={bench.hasParent} />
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

/** Back, Undo, Redo and Preview, and the name of the sheet with its field. */
export const BuilderHead = ({ title, work, id, isWide }: BuilderHeadProps): JSX.Element => {
  const [choice, setChoice] = useState<boolean>();
  const about = useRef<HTMLDivElement>(null);
  const isOpen = work !== undefined && (choice ?? work.bench.isBlank);
  const toggle = (): void => setChoice(!isOpen);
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
      <Toolbar onBack={() => goBack({ page: 'my-work' })} {...(isWide ? { lead } : {})}>{work && <Commands work={work} id={id} isWide={isWide} />}</Toolbar>
      {!isWide && lead}
      {isOpen && (
        <div class="builder-name">
          <NameField label="Name of this sheet" name={title} session={work.bench.session} rename={(sheet, name) => ({ ...sheet, name })} onEnter={shut} />
        </div>
      )}
    </header>
  );
};
