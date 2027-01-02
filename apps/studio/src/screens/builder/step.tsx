import type { JSX } from 'preact';
import type { StepPlace } from '../../engine/step-edits.js';
import type { ReadStep } from '../../engine/sheet-reading.js';
import { practiceWords } from '../../engine/step-words.js';
import { pressed } from '../../ui/button.js';
import { Figure } from '../../ui/figure.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Grip } from '../../ui/grip.js';
import { ObjectRow } from '../../ui/object-row.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { Tally } from '../../ui/tally.js';
import type { StepOwner } from '../sheet/use-step-owner.js';
import { noFigureWords } from '../words.js';
import { StepDetails, type StepCommands } from './step-details.js';
import { poseAt } from './places.js';
import type { StartCommand } from './use-opening.js';

export interface StepRowCommands extends StepCommands {
  /** Opens what there is to say about a step, or closes it when it is open. */
  readonly onToggleStep: (place: StepPlace) => void;
  /** Selects a step, or takes it out again. */
  readonly onPick: (place: StepPlace) => void;
}

interface StepProps extends StepRowCommands {
  readonly step: ReadStep;
  readonly place: StepPlace;
  readonly isOpen: boolean;
  readonly startsAt: StartCommand | undefined;
  /** Whether it is selected. Undefined while nobody selects. */
  readonly picked: boolean | undefined;
  /** The ids of the asanas that live in this sheet alone. */
  readonly onlyHere: ReadonlySet<string>;
  readonly ownerOf: StepOwner;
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

/** It opens the step, and while somebody selects it picks it. Its area is the whole row. */
const Name = ({ step: { words: { name, numbers } }, place, isOpen, picked, onToggleStep, onPick }: StepProps): JSX.Element => {
  const number = numbers.join(' + ');
  if (picked !== undefined) return <Checkbox label={`${number} ${name}`} checked={picked} onToggle={() => onPick(place)} />;
  return (
    <button type="button" class="object-name" aria-expanded={isOpen} onClick={pressed(() => onToggleStep(place))}>
      <span class="step-number">{number}</span>{' '}{name}
    </button>
  );
};

/** One step in the list, with the handle to drag it by. */
export const Step = (props: StepProps): JSX.Element => {
  const { step, step: { figure, words }, place, isOpen, startsAt, onlyHere, ownerOf, ...commands } = props;
  const isMissing = 'missing' in figure;
  const isOnlyHere = onlyHere.has(poseAt(commands.session.state.document, place) ?? '');
  const details = { place, startsAt, name: words.name, hasSides: hasSides(figure), hasFigure: !isMissing, isOnlyHere };
  return (
    <ObjectRow
      start={<Grip />}
      cover={!isMissing && <Figure view={figure} place="sample" caption={words} />}
      name={<Name {...props} />}
      below={isOpen ? <StepDetails {...commands} {...details} /> : undefined}
    >
      <OwnerMark of={ownerOf(step)} form="short" />
      <Practice step={step} isOpen={isOpen} />
      {isOnlyHere && !isOpen && <p class="step-scope">Only in this sheet</p>}
      {isMissing && <p class="step-missing">{noFigureWords(figure.missing)}</p>}
    </ObjectRow>
  );
};
