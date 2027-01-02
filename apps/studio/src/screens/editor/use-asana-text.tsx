import { useMemo, useState } from 'preact/hooks';
import { asanaText, readAsanaText, type TextProblem } from '../../engine/asana-text.js';
import type { EditedAsana } from './panel.js';
import { useGesture } from './use-gesture.js';

interface AsanaText {
  readonly text: string;
  readonly problems: readonly TextProblem[];
  /** The asana was changed in another way after this was typed. */
  readonly isBehind: boolean;
  readonly type: (text: string) => void;
  readonly leave: () => void;
  /** Gives the text up for the one of the asana. */
  readonly drop: () => void;
}

const NO_PROBLEMS: readonly TextProblem[] = [];

/**
 * The asana as a text. As soon as what is typed is an asana the figure is that one; until then the figure stays. What is typed
 * until the field is left is one step for undo.
 */
export const useAsanaText = ({ session, state: { document, typed } }: EditedAsana): AsanaText => {
  const written = useMemo(() => asanaText(document), [document]);
  // As it was typed, until the field is left: a comment or a space says nothing to the asana.
  const [valid, setValid] = useState<string>();
  const { change, end } = useGesture(session);
  const problems = useMemo(() => {
    const reading = typed && readAsanaText(typed.text, document.id);
    return reading && 'problems' in reading ? reading.problems : NO_PROBLEMS;
  }, [typed, document.id]);

  const type = (text: string): void => {
    const reading = readAsanaText(text, session.state.document.id);
    if ('asana' in reading) {
      change(() => reading.asana);
      session.type(undefined);
      setValid(text);
    } else {
      // The draft has it, so it is there again after the browser was closed.
      session.type({ text, beside: asanaText(session.state.document) });
      setValid(undefined);
    }
  };
  const drop = (): void => {
    session.type(undefined);
    setValid(undefined);
  };
  const leave = (): void => {
    end();
    setValid(undefined);
  };
  return { text: typed?.text ?? valid ?? written, problems, isBehind: problems.length > 0 && typed?.beside !== written, type, leave, drop };
};
