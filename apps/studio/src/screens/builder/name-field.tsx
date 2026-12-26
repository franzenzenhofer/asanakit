import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../store/session.js';
import { Field } from '../../ui/field.js';
import type { Sheet } from './workbench.js';

interface NameFieldProps {
  readonly label: string;
  readonly name: string;
  readonly session: Session<'sheet'>;
  /** Gives the sheet with this name in it. */
  readonly rename: (sheet: Sheet, name: string) => Sheet;
  /** Enter was pressed. */
  readonly onEnter: () => void;
  /** Whether it takes the focus when it appears, with its text selected, so that typing replaces it. */
  readonly startsHere?: boolean;
}

const EMPTY = 'A name cannot be empty, so the last one stays.';

interface Typing {
  /** Undefined while nobody types. */
  readonly typed: string | undefined;
  readonly type: (text: string) => void;
  readonly finish: () => void;
}

/** What is typed until the field is left is one step for undo. */
const useTyping = ({ session, rename }: Pick<NameFieldProps, 'session' | 'rename'>): Typing => {
  const [typed, setTyped] = useState<string>();
  const isTyping = useRef(false);

  const end = (): void => {
    if (isTyping.current) session.endGesture();
    isTyping.current = false;
  };
  // A browser does not always say that a field which is taken off the page was left.
  useEffect(() => end, []);

  return {
    typed,
    type: (text: string): void => {
      if (!isTyping.current) session.beginGesture();
      isTyping.current = true;
      setTyped(text);
      const name = text.trim();
      session.change((sheet, start) => (name === '' ? start : rename(sheet, name)));
    },
    finish: (): void => {
      end();
      setTyped(undefined);
    },
  };
};

const onEnterKey = (run: () => void) => (event: JSX.TargetedKeyboardEvent<HTMLInputElement>): void => {
  if (event.key !== 'Enter' || event.isComposing) return;
  // The focus goes to a button then, and the same key would press it.
  event.preventDefault();
  run();
};

/** The name of a sheet or of a section. It changes with every letter, and without a letter the name from before stays. */
export const NameField = ({ label, name, session, rename, onEnter, startsHere = false }: NameFieldProps): JSX.Element => {
  const input = useRef<HTMLInputElement>(null);
  const { typed, type, finish } = useTyping({ session, rename });

  useEffect(() => {
    if (!startsHere) return;
    input.current?.focus();
    input.current?.select();
  }, []);

  return (
    <Field label={label} {...(typed?.trim() === '' ? { error: EMPTY } : {})}>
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
