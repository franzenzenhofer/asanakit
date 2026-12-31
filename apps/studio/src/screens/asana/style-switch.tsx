import type { JSX } from 'preact';
import { useId, useState } from 'preact/hooks';
import type { FigureView, StyleId } from '../../engine/render.js';
import { STYLE_CHOICES } from '../../engine/settings.js';
import { chooseStyle } from '../../store/choose-style.js';
import { chosenStyle } from '../../store/chosen.js';
import type { StoreFault } from '../../store/faults.js';
import { Figure } from '../../ui/figure.js';
import { MessagePlace } from '../../ui/message.js';
import { chooseFirstOrLast } from '../../ui/segmented.js';
import { StripRow } from '../../ui/strip-row.js';
import { faultWords } from '../words.js';

/** Every style, shown with this very asana. It is the choice of Settings, so the Library, 3D and the files follow it. */
export const StyleSwitch = ({ view }: { readonly view: FigureView }): JSX.Element | null => {
  const name = useId();
  const [failed, setFailed] = useState<{ readonly fault: StoreFault; readonly wanted: StyleId }>();
  const style = chosenStyle.value;
  if (style === undefined) return null;
  const choose = async (wanted: StyleId): Promise<void> => {
    const answer = await chooseStyle(wanted);
    setFailed('fault' in answer ? { fault: answer.fault, wanted } : undefined);
  };
  return (
    <div class="style-switch">
      <StripRow role="radiogroup" label="Drawn as" chosen={style} onKeyDown={chooseFirstOrLast}>
        {STYLE_CHOICES.map(({ value, label }) => (
          <label key={value} class="strip-item">
            <input class="visually-hidden" type="radio" name={name} checked={value === style} onChange={() => void choose(value)} />
            <span aria-hidden="true"><Figure view={{ ...view, style: value }} place="thumb" /></span>
            {label}
          </label>
        ))}
      </StripRow>
      <MessagePlace message={failed && { text: faultWords(failed.fault), tone: 'error', actions: [{ label: 'Retry', run: () => void choose(failed.wanted) }] }} />
    </div>
  );
};

/** What the two tones on the body mean. The stripes say it without a colour too. */
export const MuscleKey = ({ view: { pose: { muscles } } }: { readonly view: FigureView }): JSX.Element | null => {
  if (chosenStyle.value !== 'anatomy' || muscles.engaged.length + muscles.stretched.length === 0) return null;
  return (
    <p class="muscle-key">
      <span class="muscle-working">Working</span>
      <span class="muscle-stretched">Stretching</span>
    </p>
  );
};
