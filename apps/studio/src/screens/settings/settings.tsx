import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { libraryPose } from '../../engine/library.js';
import { INITIAL_SETTINGS, PAPER_CHOICES, SIDE_CHOICES, STYLE_CHOICES, type Settings as Chosen } from '../../engine/settings.js';
import { goBack, pageOf } from '../../router.js';
import { chosen } from '../../store/chosen.js';
import type { StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { keepSettings } from '../../store/settings.js';
import type { Choice } from '../../ui/choice.js';
import { Figure } from '../../ui/figure.js';
import { MessagePlace } from '../../ui/message.js';
import { RadioList } from '../../ui/radio-list.js';
import { Segmented } from '../../ui/segmented.js';
import { Toolbar } from '../../ui/toolbar.js';
import { faultWords } from '../words.js';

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
  readonly chosen: Value;
  readonly onChoose: (value: Value) => void;
}

const Pair = <Value extends string>(props: PairProps<Value>): JSX.Element => (
  <div class="setting">
    <span aria-hidden="true">{props.label}</span>
    <Segmented {...props} />
  </div>
);

interface ChoicesProps extends Chosen {
  readonly onChoose: (wanted: Partial<Chosen>) => void;
}

const Choices = ({ style: chosenStyle, paper: chosenPaper, startSide: chosenSide, onChoose }: ChoicesProps): JSX.Element => (
  <div class="settings">
    <RadioList label="Figure style" about="For this device and new sheets." choices={styleRows} chosen={chosenStyle} onChoose={(style) => onChoose({ style })} />
    <section class="new-sheets">
      <h2>New sheets</h2>
      <Pair label="Paper size" choices={PAPER_CHOICES} chosen={chosenPaper} onChoose={(paper) => onChoose({ paper })} />
      <Pair label="Start side" choices={SIDE_CHOICES} chosen={chosenSide} onChoose={(startSide) => onChoose({ startSide })} />
    </section>
  </div>
);

interface Failed {
  readonly fault: StoreFault;
  /** What was tapped. It is not shown as chosen, because it is not stored. */
  readonly wanted: Partial<Chosen>;
}

/** Each choice is stored at once, and shown when it is. */
export const Settings = (): JSX.Element => {
  const [failed, setFailed] = useState<Failed>();
  const now = chosen.value;
  const change = async (wanted: Partial<Chosen>): Promise<void> => {
    if (now === undefined) return;
    const answer = await answerFrom(() => keepSettings({ ...now.settings, ...wanted }));
    setFailed('fault' in answer ? { fault: answer.fault, wanted } : undefined);
  };
  const choose = (wanted: Partial<Chosen>): void => void change(wanted);
  const message = failed && { text: faultWords(failed.fault), tone: 'error' as const, actions: [{ label: 'Retry', run: (): void => choose(failed.wanted) }] };
  return (
    <>
      <Toolbar onBack={() => goBack({ page: 'my-work' })} lead={<h1 tabIndex={-1}>{pageOf({ page: 'settings' }).title}</h1>} />
      <MessagePlace message={message} />
      {now?.fault !== undefined && <MessagePlace message={{ text: faultWords(now.fault), tone: 'error', actions: [] }} />}
      {now !== undefined && <Choices {...now.settings} onChoose={choose} />}
    </>
  );
};
