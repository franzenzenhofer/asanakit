import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import type { WorkingDocuments } from '../../engine/work.js';
import type { Session } from '../../store/session.js';
import { Field } from '../../ui/field.js';
import { useTyping } from './use-typing.js';

interface NameFieldProps<Kind extends DocumentKind> {
  readonly label: string;
  readonly name: string;
  readonly session: Session<Kind>;
  /** Gives the asana, the sheet or the collection with this name in it. */
  readonly rename: (work: WorkingDocuments[Kind], name: string) => WorkingDocuments[Kind];
  /** Enter was pressed. */
  readonly onEnter: () => void;
  /** Whether it takes the focus when it appears, with its text selected, so that typing replaces it. */
  readonly startsHere?: boolean;
  readonly isLabelHidden?: boolean;
}

const EMPTY = 'A name cannot be empty, so the last one stays.';

const onEnterKey = (run: () => void) => (event: JSX.TargetedKeyboardEvent<HTMLInputElement>): void => {
  if (event.key !== 'Enter' || event.isComposing) return;
  // The focus goes to a button then, and the same key would press it.
  event.preventDefault();
  run();
};

/** The name of an asana, a sheet, a section or a collection. It changes with every letter, and without a letter the name from before stays. */
export const NameField = <Kind extends DocumentKind>({ label, name, session, rename, onEnter, startsHere = false, isLabelHidden = false }: NameFieldProps<Kind>): JSX.Element => {
  const input = useRef<HTMLInputElement>(null);
  const { typed, type, finish } = useTyping(session, (work, text, start) => (text.trim() === '' ? start : rename(work, text.trim())));

  useEffect(() => {
    if (!startsHere) return;
    input.current?.focus();
    input.current?.select();
  }, []);

  return (
    <Field label={label} isLabelHidden={isLabelHidden} {...(typed?.trim() === '' ? { error: EMPTY } : {})}>
      {(ties) => (
        <input
          {...ties}
          ref={input}
          class="control"
          type="text"
          enterkeyhint="done"
          value={typed ?? name}
          onInput={(event) => type(event.currentTarget.value)}
          onBlur={finish}
          onKeyDown={onEnterKey(() => { finish(); onEnter(); })}
        />
      )}
    </Field>
  );
};
