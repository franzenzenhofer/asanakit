import type { JSX } from 'preact';
import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { goTo, pageOf, parseRoute } from '../../router.js';
import type * as reader from '../../share/given.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import { Button } from '../../ui/button.js';
import { FileArea } from '../../ui/file-area.js';
import { MessagePlace } from '../../ui/message.js';
import { TextArea } from '../../ui/text-area.js';
import { faultWords } from '../words.js';
import { Received } from './received.js';
import { refusalWords } from './words.js';
import { withLibrary } from './with-library.js';

const ONE_FILE = 'Studio opens one file at a time. Choose one of them.';

interface WaysProps {
  readonly onText: (text: string) => void;
}

interface Taking {
  /** Why the last thing was not opened. */
  readonly problem: string | undefined;
  readonly setProblem: (problem: string | undefined) => void;
  readonly isBusy: boolean;
  readonly take: (readWith: (from: typeof reader) => Promise<reader.Given>) => Promise<void>;
}

const problemIn = (answer: Answer<reader.Given>): string | undefined => {
  if ('fault' in answer) return faultWords(answer.fault);
  return 'fault' in answer.value ? refusalWords(answer.value.fault) : undefined;
};

/** Reads what is given. A link leads to its own page, a text is shown by `onText`, and anything else stays here with a reason. */
const useGiven = (onText: WaysProps['onText']): Taking => {
  const [problem, setProblem] = useState<string>();
  const [isBusy, setBusy] = useState(false);
  const take = async (readWith: (from: typeof reader) => Promise<reader.Given>): Promise<void> => {
    setBusy(true);
    const answer = await answerFrom(async () => readWith(await withLibrary(() => import('../../share/given.js'))));
    setBusy(false);
    setProblem(problemIn(answer));
    if (!('value' in answer)) return;
    if ('text' in answer.value) onText(answer.value.text);
    if (!('address' in answer.value)) return;
    const route = parseRoute(answer.value.address);
    if (route.page === 'receive') goTo(route);
  };
  return { problem, setProblem, isBusy, take };
};

/** A file, a link or a text. */
const Ways = ({ onText }: WaysProps): JSX.Element => {
  const [pasted, setPasted] = useState('');
  const { problem, setProblem, isBusy, take } = useGiven(onText);
  const takeFiles = ([file, ...others]: readonly File[]): void => {
    if (file === undefined) return;
    if (others.length > 0) setProblem(ONE_FILE);
    else void take(({ readFile }) => readFile(file));
  };
  return (
    <>
      <h1 tabIndex={-1}>{pageOf({ page: 'import' }).title}</h1>
      <div class="import">
        <p>Open a sheet or an asana from a file, a link or a text. You see it first. Nothing in My work changes until you keep it or make it your own.</p>
        <FileArea onFiles={takeFiles}>Choose a file</FileArea>
        <MessagePlace message={problem === undefined ? undefined : { text: problem, tone: 'error', actions: [] }} onDismiss={() => setProblem(undefined)} />
        <TextArea label="Or paste a link or a text" value={pasted} onInput={setPasted} />
        <Button kind="primary" onClick={() => void take(({ readPasted }) => readPasted(pasted))} disabled={pasted.trim() === ''} busy={isBusy}>Open</Button>
      </div>
    </>
  );
};

const ReceivedText = ({ text, onOther }: { readonly text: string; readonly onOther: () => void }): JSX.Element => {
  const read = useCallback(async () => (await withLibrary(() => import('../../share/codec.js'))).readText(text), [text]);
  return <Received read={read}><Button kind="link" onClick={onOther}>Import something else</Button></Received>;
};

/** The way in for everything that is no tap on a link. */
export const Import = (): JSX.Element => {
  const [text, setText] = useState<string>();
  const wasShown = useRef(false);
  // The address stays, so the shell does not see that this is another page now. The focus must never be on nothing in between.
  useLayoutEffect(() => {
    if (wasShown.current) document.querySelector<HTMLElement>('main h1')?.focus();
    wasShown.current = true;
  }, [text]);
  return text === undefined ? <Ways onText={setText} /> : <ReceivedText text={text} onOther={() => setText(undefined)} />;
};
