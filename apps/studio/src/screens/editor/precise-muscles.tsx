import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { isNamed, MUSCLE_GROUPS, STYLE_WITH_MUSCLES, withMuscleToggled, type MuscleWork } from '../../engine/muscle-choices.js';
import { chosenStyle } from '../../store/chosen.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Segmented } from '../../ui/segmented.js';
import type { PanelProps } from './panel.js';

const WORK = [{ value: 'engaged', label: 'Engaged' }, { value: 'stretched', label: 'Stretched' }] as const;

const HIDDEN = `The figure shows them in the style ${STYLE_WITH_MUSCLES}. You can choose it in Settings.`;

export const PreciseMuscles = ({ session, state: { document } }: PanelProps): JSX.Element => {
  const [work, setWork] = useState<MuscleWork>('engaged');
  return (
    <div class="precise-part">
      {chosenStyle.value !== 'anatomy' && <p class="precise-hint">{HIDDEN}</p>}
      <Segmented label="What the muscles do" choices={WORK} chosen={work} onChoose={setWork} />
      {MUSCLE_GROUPS.map(({ label, muscles }) => (
        <fieldset key={label} class="precise-muscles">
          <legend>{label}</legend>
          {muscles.map((muscle) => (
            <Checkbox
              key={muscle.id} label={muscle.label} checked={isNamed(document, work, muscle.id)}
              onToggle={() => session.change((asana) => withMuscleToggled(asana, work, muscle.id))}
            />
          ))}
        </fieldset>
      ))}
    </div>
  );
};
