import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { libraryPose } from '../../engine/library.js';
import { INITIAL_SETTINGS, PAPER_CHOICES, SIDE_CHOICES, STYLE_CHOICES, wholeSettings, type Settings as Chosen } from '../../engine/settings.js';
import { pageOf } from '../../router.js';
import { chosen, retrySettings } from '../../store/chosen.js';
import type { StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { keepSettings } from '../../store/settings.js';
import type { Choice } from '../../ui/choice.js';
import { Figure } from '../../ui/figure.js';
import { MessagePlace } from '../../ui/message.js';
import { PageHead } from '../../ui/page-head.js';
import { RadioList } from '../../ui/radio-list.js';
import { Section } from '../../ui/section.js';
import { Segmented } from '../../ui/segmented.js';
import { faultWords } from '../words.js';
import { stillToChooseWords } from './words.js';
import { YourWork } from './your-work.js';

/** It shows arms, legs, trunk and floor in every style. */
const SAMPLE = libraryPose('virabhadrasana-b');

const { style: initialStyle } = INITIAL_SETTINGS;

/** The row says the name of the style already, and the asana in it is not what somebody chooses. */
const styleRows = STYLE_CHOICES.map(({ value, label }) => ({
  value, label,
  ...(value === initialStyle ? { note: 'Default' } : {}),
  sample: SAMPLE && <span aria-hidden="true"><Figure view={{ ...SAMPLE, style: value }} place="sample" /></span>,
}));

interface PairProps<Value extends string> {
  readonly label: string;
  readonly choices: readonly Choice<Value>[];
  readonly chosen: Value | undefined;
  readonly onChoose: (value: Value) => void;
}

const Pair = <Value extends string>(props: PairProps<Value>): JSX.Element => (
  <div class="setting">
    <span aria-hidden="true">{props.label}</span>
    <Segmented {...props} />
  </div>
);

interface ChoicesProps {
  /** What is chosen, or what of it as long as something is missing. */
  readonly picked: Partial<Chosen>;
  readonly onChoose: (wanted: Partial<Chosen>) => void;
}

const Choices = ({ picked: { style: chosenStyle, paper: chosenPaper, startSide: chosenSide }, onChoose }: ChoicesProps): JSX.Element => (
  <div class="settings">
    <RadioList label="Figure style" about="For this device and new sheets." choices={styleRows} chosen={chosenStyle} onChoose={(style) => onChoose({ style })} />
    <Section title="New sheets">
      <Pair label="Paper size" choices={PAPER_CHOICES} chosen={chosenPaper} onChoose={(paper) => onChoose({ paper })} />
      <Pair label="Start side" choices={SIDE_CHOICES} chosen={chosenSide} onChoose={(startSide) => onChoose({ startSide })} />
    </Section>
  </div>
);

interface Failed {
  readonly fault: StoreFault;
  /** What was tapped. It is not shown as chosen, because it is not stored. */
  readonly wanted: Partial<Chosen>;
}

interface Choosing {
  /** Undefined as long as nobody knows what the record says: what could not be read is not written over. */
  readonly picked: Partial<Chosen> | undefined;
  readonly choose: (wanted: Partial<Chosen>) => void;
  readonly failed: Failed | undefined;
}

/**
 * Each choice is stored at once, and shown when it is. Only a whole record can be stored. So after one that was refused, what
 * is chosen first stays on the page until nothing is missing.
 */
const useChoosing = (): Choosing => {
  const [failed, setFailed] = useState<Failed>();
  const [begun, setBegun] = useState<Partial<Chosen>>({});
  const now = chosen.value;
  const valid = now !== undefined && 'refused' in now ? { ...now.valid, ...begun } : undefined;
  const picked = now !== undefined && 'settings' in now ? now.settings : valid;
  const isWhole = now !== undefined && 'settings' in now;
  useEffect(() => {
    if (isWhole) setBegun({});
  }, [isWhole]);
  const change = async (wanted: Partial<Chosen>): Promise<void> => {
    const next = { ...picked, ...wanted };
    const whole = wholeSettings(next);
    if (whole === undefined) {
      setBegun(next);
      return;
    }
    const answer = await answerFrom(() => keepSettings(whole));
    setFailed('fault' in answer ? { fault: answer.fault, wanted } : undefined);
  };
  return { picked, failed, choose: (wanted) => void change(wanted) };
};

export const Settings = (): JSX.Element => {
  const { picked, failed, choose } = useChoosing();
  const fault = chosen.value !== undefined && 'settings' in chosen.value ? chosen.value.fault : undefined;
  const message = failed && { text: faultWords(failed.fault), tone: 'error' as const, actions: [{ label: 'Retry', run: (): void => choose(failed.wanted) }] };
  return (
    <>
      <PageHead title={pageOf({ page: 'settings' }).title} parent={{ page: 'home' }} titlePlace="beside" />
      <MessagePlace message={message} />
      {fault !== undefined && <MessagePlace message={{ text: faultWords(fault), tone: 'error', actions: [{ label: 'Retry', run: retrySettings }] }} />}
      <div role="status">{picked && wholeSettings(picked) === undefined && <p>{stillToChooseWords(picked)}</p>}</div>
      {picked && <Choices picked={picked} onChoose={choose} />}
      <YourWork />
    </>
  );
};
