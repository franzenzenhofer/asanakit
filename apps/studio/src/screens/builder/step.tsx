import type { JSX } from 'preact';
import type { StepPlace } from '../../engine/step-edits.js';
import type { ReadStep } from '../../engine/sheet-reading.js';
import { practiceWords } from '../../engine/step-words.js';
import { pressed } from '../../ui/button.js';
import { Figure } from '../../ui/figure.js';
import { ObjectRow } from '../../ui/object-row.js';
import { Tally } from '../../ui/tally.js';
import { noFigureWords } from '../words.js';
import { StepDetails, type StepCommands } from './step-details.js';

export interface StepRowCommands extends StepCommands {
  /** Opens what there is to say about a step, or closes it when it is open. */
  readonly onToggleStep: (place: StepPlace) => void;
}

interface StepProps extends StepRowCommands {
  readonly step: ReadStep;
  readonly place: StepPlace;
  readonly isOpen: boolean;
}

/** Nobody knows the sides of an asana that is not on this device, so there all of them are offered. */
const hasSides = (figure: ReadStep['figure']): boolean => ('missing' in figure ? figure.missing !== 'no-side' : figure.pose.shows !== undefined);

const Practice = ({ step: { figure, words }, isOpen }: Pick<StepProps, 'step' | 'isOpen'>): JSX.Element => (
  // The figure has said it aloud.
  <p class="step-practice" aria-hidden={!('missing' in figure)}>
    {practiceWords(words)}
    {isOpen && words.hold !== undefined && 'breaths' in words.hold && <Tally count={words.hold.breaths} />}
  </p>
);

/** One step in the list. Its name opens it, and the whole row is the name. */
export const Step = ({ step, place, isOpen, onToggleStep, ...commands }: StepProps): JSX.Element => {
  const { figure, words } = step;
  const isMissing = 'missing' in figure;
  return (
    <ObjectRow
      cover={!isMissing && <Figure view={figure} place="thumb" caption={words} />}
      name={(
        <button type="button" class="object-name" aria-expanded={isOpen} onClick={pressed(() => onToggleStep(place))}>
          <span class="step-number">{words.numbers.join(' + ')}</span>{words.name}
        </button>
      )}
      below={isOpen ? <StepDetails {...commands} place={place} name={words.name} hasSides={hasSides(figure)} /> : undefined}
    >
      <Practice step={step} isOpen={isOpen} />
      {isMissing && <p class="step-missing">{noFigureWords(figure.missing)}</p>}
    </ObjectRow>
  );
};
