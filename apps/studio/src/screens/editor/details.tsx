import type { JSX } from 'preact';
import { chosenDetail, cuesText, detailChoices, withChoice, withCues, withSanskrit, type ChoiceDetail } from '../../engine/details.js';
import { Select } from '../../ui/select.js';
import { TextArea } from '../../ui/text-area.js';
import { TextField } from '../../ui/text-field.js';
import { NameField } from '../builder/name-field.js';
import { useTyping } from '../builder/use-typing.js';
import type { PanelProps } from './panel.js';

type DetailsProps = Pick<PanelProps, 'session' | 'state'>;

/** On a phone the keyboard goes away with the focus. */
const leaveField = (): void => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

/** While the field is empty: what stands there again when it is left. */
const emptyHint = (typed: string | undefined, original: string | undefined, { base }: PanelProps['session']): { readonly hint?: string } =>
  (typed?.trim() === '' && base !== undefined && original !== undefined ? { hint: `Left empty, it is as in ${base.name}.` } : {});

const Sanskrit = ({ session, state }: DetailsProps): JSX.Element => {
  const { typed, type, finish } = useTyping(session, (asana, text) => withSanskrit(asana, text, session.base));
  return (
    <TextField
      label="Sanskrit name" lang="sa-Latn" value={typed ?? state.document.sanskrit ?? ''} onInput={type} onLeave={finish}
      {...emptyHint(typed, session.base?.sanskrit, session)}
    />
  );
};

const Cues = ({ session, state }: DetailsProps): JSX.Element => {
  const { typed, type, finish } = useTyping(session, (asana, text) => withCues(asana, text, session.base));
  return (
    <TextArea
      label="Cues, one on each line" value={typed ?? cuesText(state.document)} onInput={type} onLeave={finish}
      {...emptyHint(typed, session.base?.cues?.[0], session)}
    />
  );
};

const CHOICES: readonly { readonly detail: ChoiceDetail; readonly label: string }[] = [
  { detail: 'breath', label: 'Breath' }, { detail: 'drishti', label: 'Gaze' }, { detail: 'difficulty', label: 'Level' },
];

/** What the asana says about itself. A text is one step for undo from its first letter until the field is left, a choice is one. */
export const Details = ({ session, state }: DetailsProps): JSX.Element => (
  <div class="editor-details">
    <NameField label="Name of this asana" name={state.document.name} session={session} rename={(asana, to) => ({ ...asana, name: to })} onEnter={leaveField} />
    <Sanskrit session={session} state={state} />
    <Cues session={session} state={state} />
    {CHOICES.map(({ detail, label }) => (
      <Select
        key={detail} label={label} choices={detailChoices(detail, session.base)} chosen={chosenDetail(state.document, detail)}
        onChoose={(value) => session.change((asana) => withChoice(asana, detail, value, session.base))}
      />
    ))}
  </div>
);
