import type { JSX } from 'preact';
import { readAmount, stepAmount, type Limits } from './amount.js';
import { IconButton } from './icon-button.js';

interface StepperProps {
  /** What is counted: "Hold", "Rounds". */
  readonly label: string;
  readonly amount: number;
  readonly limits: Limits;
  /** The word after the number: "breath" for 1, "breaths" for 5. */
  readonly unit: (amount: number) => string;
  readonly onChange: (amount: number) => void;
}

/** A number with minus and plus. Typing works too; what is no number leaves the amount as it was. */
export const Stepper = ({ label, amount, limits, unit, onChange }: StepperProps): JSX.Element => {
  const step = (direction: 'less' | 'more') => (): void => onChange(stepAmount(amount, direction, limits));

  const commit = (event: JSX.TargetedEvent<HTMLInputElement>): void => {
    const typed = readAmount(event.currentTarget.value, limits) ?? amount;
    event.currentTarget.value = String(typed);
    if (typed !== amount) onChange(typed);
  };

  return (
    <div class="stepper" role="group" aria-label={label}>
      <IconButton icon="minus" label={`Less, ${label}`} atLimit={amount <= limits.min} onClick={step('less')} />
      <label class="control stepper-field">
        <input type="number" inputMode="numeric" aria-label={label} min={limits.min} max={limits.max} value={amount} onChange={commit} />
        {unit(amount)}
      </label>
      <IconButton icon="plus" label={`More, ${label}`} atLimit={amount >= limits.max} onClick={step('more')} />
      {/* The focus stays on the button, so the new amount has to be said. */}
      <output class="visually-hidden">{`${amount} ${unit(amount)}`}</output>
    </div>
  );
};
