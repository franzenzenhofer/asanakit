import type { ComponentChildren, JSX } from 'preact';
import { useCallback, useLayoutEffect, useState } from 'preact/hooks';
import { goTo, pageOf, parseRoute } from '../../router.js';
import type * as reader from '../../share/given.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import { Button } from '../../ui/button.js';
import { FileArea } from '../../ui/file-area.js';
import { MessagePlace } from '../../ui/message.js';
import { TextArea } from '../../ui/text-area.js';
import { useDrop } from '../../ui/use-drop.js';
import { faultWords } from '../words.js';
import { ReceivedFile } from './received-file.js';
import { Received } from './received.js';
import { refusalWords } from './words.js';
import { withLibrary } from './with-library.js';

const ONE_FILE = 'Studio opens one file at a time. Choose one of them.';

/** What a file or a text turned out to be. */
type Shown = Extract<reader.Given, { readonly text: string } | { readonly several: unknown }>;

interface Taking {
  /** Why the last thing was not opened. */
  readonly problem: string | undefined;
  readonly setProblem: (problem: string | undefined) => void;
  readonly isBusy: boolean;
  readonly takeFiles: (files: readonly File[]) => void;
  readonly takePasted: (pasted: string) => void;
}

const problemIn = (answer: Answer<reader.Given>): string | undefined => {
  if ('fault' in answer) return faultWords(answer.fault);
  return 'fault' in answer.value ? refusalWords(answer.value.fault) : undefined;
};

/** Reads what is given. A link leads to its own page, `onShown` gets what can be shown here, and anything else is refused with a reason. */
const useGiven = (onShown: (shown: Shown) => void): Taking => {
  const [problem, setProblem] = useState<string>();
  const [isBusy, setBusy] = useState(false);
  const take = async (readWith: (from: typeof reader) => Promise<reader.Given>): Promise<void> => {
    setBusy(true);
    const answer = await answerFrom(async () => readWith(await withLibrary(() => import('../../share/given.js'))));
    setBusy(false);
    setProblem(problemIn(answer));
    if (!('value' in answer) || 'fault' in answer.value) return;
    if (!('address' in answer.value)) return onShown(answer.value);
    const route = parseRoute(answer.value.address);
    if (route.page === 'receive') goTo(route);
  };
  const takeFiles = ([file, ...others]: readonly File[]): void => {
    if (file === undefined) return;
    if (others.length > 0) setProblem(ONE_FILE);
    else void take(({ readFile }) => readFile(file));
  };
  return { problem, setProblem, isBusy, takeFiles, takePasted: (pasted) => void take(({ readPasted }) => readPasted(pasted)) };
};

const Problem = ({ taking: { problem, setProblem } }: { readonly taking: Taking }): JSX.Element => (
  <MessagePlace message={problem === undefined ? undefined : { text: problem, tone: 'error', actions: [] }} onDismiss={() => setProblem(undefined)} />
);

/** A file, a link or a text. */
const Ways = ({ taking, isOver }: { readonly taking: Taking; readonly isOver: boolean }): JSX.Element => {
  const [pasted, setPasted] = useState('');
  return (
    <>
      <h1 tabIndex={-1}>{pageOf({ page: 'import' }).title}</h1>
      <div class="import">
        <p>Open sheets and asanas from a file, a link or a text. You see them first. Nothing in My work changes until you keep something or make it your own.</p>
        <FileArea onFiles={taking.takeFiles} isOver={isOver}>Choose a file</FileArea>
        <Problem taking={taking} />
        <TextArea label="Or paste a link or a text" value={pasted} onInput={setPasted} />
        <Button kind="primary" onClick={() => taking.takePasted(pasted)} disabled={pasted.trim() === ''} busy={taking.isBusy}>Open</Button>
      </div>
    </>
  );
};

const ReceivedText = ({ text, children }: { readonly text: string; readonly children: ComponentChildren }): JSX.Element => {
  const read = useCallback(async () => (await withLibrary(() => import('../../share/codec.js'))).readText(text), [text]);
  return <Received read={read}>{children}</Received>;
};

/** The way in for everything that is no tap on a link. A file can be dropped at any time, also on what is shown already. */
export const Import = (): JSX.Element => {
  const [shown, setShown] = useState<Shown>();
  // Each one that is opened is another screen: no answer to a question of the one before counts for it.
  const [turn, setTurn] = useState(0);
  const show = (next: Shown | undefined): void => {
    setShown(next);
    setTurn((before) => before + 1);
  };
  const taking = useGiven(show);
  const isOver = useDrop(taking.takeFiles);
  // The address stays, so the shell does not see that this is another page now. The focus must never be on nothing in between.
  useLayoutEffect(() => {
    if (turn > 0) document.querySelector<HTMLElement>('main h1')?.focus();
  }, [turn]);
  if (shown === undefined) return <Ways taking={taking} isOver={isOver} />;
  const back = <Button kind="link" onClick={() => show(undefined)}>Import something else</Button>;
  return (
    <>
      <Problem taking={taking} />
      {'text' in shown ? <ReceivedText key={turn} text={shown.text}>{back}</ReceivedText> : <ReceivedFile key={turn} file={shown.several}>{back}</ReceivedFile>}
    </>
  );
};
