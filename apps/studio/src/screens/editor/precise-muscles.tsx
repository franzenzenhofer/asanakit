import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { isNamed, MUSCLE_GROUPS, STYLE_WITH_MUSCLES, withMuscleToggled, type MuscleSide, type MuscleWork } from '../../engine/muscle-choices.js';
import { chooseStyle } from '../../store/choose-style.js';
import { chosenStyle } from '../../store/chosen.js';
import type { StoreFault } from '../../store/faults.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { MessagePlace } from '../../ui/message.js';
import { Segmented } from '../../ui/segmented.js';
import { faultWords } from '../words.js';
import type { PanelProps } from './panel.js';

const WORK = [{ value: 'engaged', label: 'Engaged' }, { value: 'stretched', label: 'Stretched' }] as const;

const SIDES = [{ value: 'both', label: 'Both sides' }, { value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }] as const;

const HIDDEN = `The figure shows them in the style ${STYLE_WITH_MUSCLES}.`;

/** The way to see what is chosen here, without a way to Settings and back. */
const ShowMuscles = (): JSX.Element => {
  const [fault, setFault] = useState<StoreFault>();
  const show = async (): Promise<void> => {
    const answer = await chooseStyle('anatomy');
    setFault('fault' in answer ? answer.fault : undefined);
  };
  return (
    <>
      <p class="precise-hint">{HIDDEN}</p>
      {chosenStyle.value !== undefined && <Button onClick={() => void show()}>{`Draw as ${STYLE_WITH_MUSCLES}`}</Button>}
      <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [] }} />
    </>
  );
};

export const PreciseMuscles = ({ session, state: { document } }: PanelProps): JSX.Element => {
  const [work, setWork] = useState<MuscleWork>('engaged');
  const [side, setSide] = useState<MuscleSide>('both');
  return (
    <div class="precise-part">
      {chosenStyle.value !== 'anatomy' && <ShowMuscles />}
      <Segmented label="What the muscles do" choices={WORK} chosen={work} onChoose={setWork} />
      <Segmented label="On which side" choices={SIDES} chosen={side} onChoose={setSide} />
      {MUSCLE_GROUPS.map(({ label, muscles }) => (
        <fieldset key={label} class="precise-muscles">
          <legend>{label}</legend>
          {muscles.map((muscle) => (
            <Checkbox
              key={muscle.id} label={muscle.label} checked={isNamed(document, { work, side }, muscle.id)}
              onToggle={() => session.change((asana) => withMuscleToggled(asana, { work, side }, muscle.id))}
            />
          ))}
        </fieldset>
      ))}
    </div>
  );
};
