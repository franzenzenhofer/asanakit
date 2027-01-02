import { useRef, useState } from 'preact/hooks';
import { answerFrom, type Answer } from '../../store/follow.js';
import type { ObjectStore } from '../../store/objects.js';
import { objectStore } from '../../store/opened.js';
import type { Message } from '../../ui/message.js';
import type { Offer } from './load-offer.js';
import { notSavedWords } from './words.js';

type Step = 'ready' | 'busy' | 'failed';

interface State {
  readonly step: Step;
  readonly message?: Message;
  /** What was known when it was written. Until the store is read again, the button would say "Save" for what is saved. */
  readonly before?: Answer<Offer> | undefined;
}

const READY: State = { step: 'ready' };

interface Ending<Value> {
  /** What to say about it. Undefined when nothing was written. */
  readonly say: (value: Value) => Message | undefined;
  /** Whether the button offers to do the same again after a fault. */
  readonly failed: Exclude<Step, 'busy'>;
}

export interface Writing {
  readonly step: Step;
  /** How the last one ended. */
  readonly message: Message | undefined;
  readonly dismiss: () => void;
  /** Takes the fault away, and leaves every other message. */
  readonly forgetFault: () => void;
  /** Says something that was done on another page. */
  readonly tell: (message: Message) => void;
  /** Undefined after a fault, which is the message then. */
  readonly write: <Value>(work: (store: ObjectStore) => Promise<Value>, ending: Ending<Value>) => Promise<Value | undefined>;
}

/** One change of the store at a time, and how it ended. */
export const useWriting = (offer: Answer<Offer> | undefined): Writing => {
  const [{ step, message, before }, setState] = useState<State>(READY);
  const known = useRef(offer);
  known.current = offer;

  const write: Writing['write'] = async (work, { say, failed }) => {
    const was = known.current;
    setState({ step: 'busy' });
    const answer = await answerFrom(async () => work(await objectStore()));
    if ('fault' in answer) {
      setState({ step: failed, message: { text: notSavedWords(answer.fault), tone: 'error', actions: [] } });
      return undefined;
    }
    const said = say(answer.value);
    setState(said === undefined ? READY : { step: 'ready', message: said, before: was });
    return answer.value;
  };

  return {
    step: before !== undefined && before === offer ? 'busy' : step,
    message,
    dismiss: () => setState(READY),
    tell: (said) => setState({ step: 'ready', message: said }),
    forgetFault: () => setState((now) => (now.message?.tone === 'error' ? READY : now)),
    write,
  };
};
