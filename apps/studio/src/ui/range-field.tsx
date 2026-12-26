import type { JSX } from 'preact';
import { useId, useRef } from 'preact/hooks';
import { readDegrees } from './degrees.js';

interface Ends {
  readonly min: number;
  readonly max: number;
}

interface RangeFieldProps {
  readonly label: string;
  /** In degrees. */
  readonly amount: number;
  /** What the slider covers. Without it there is only the number. */
  readonly span?: Ends | undefined;
  /** What can be typed. */
  readonly limits: Ends;
  /** The amount as it is said: "Flexion 80°". */
  readonly words: string;
  readonly note?: string | undefined;
  /** Say in the note why. */
  readonly disabled?: boolean | undefined;
  /** At every place on the way. */
  readonly onSlide: (degrees: number) => void;
  /** The slider was let go. */
  readonly onSlideEnd: () => void;
  /** A number was typed. */
  readonly onType: (degrees: number) => void;
}

interface SliderProps extends Pick<RangeFieldProps, 'label' | 'amount' | 'words' | 'disabled' | 'onSlide' | 'onSlideEnd'> {
  readonly span: Ends;
  readonly describedBy: string;
}

/**
 * A finger that goes along it is one way, and so is a key that is held. While a key is held the browser reports a change at every
 * step. Where a screen reader moves the slider there is neither finger nor key, and the change is the end.
 */
const Slider = ({ label, amount, words, span, disabled, describedBy, onSlide, onSlideEnd }: SliderProps): JSX.Element => {
  const isKeyHeld = useRef(false);
  const letGo = (): void => {
    isKeyHeld.current = false;
    onSlideEnd();
  };
  return (
    <input
      type="range" min={span.min} max={span.max} step={1} value={amount} disabled={disabled}
      aria-label={label} aria-valuetext={words} aria-describedby={describedBy}
      onInput={(event) => onSlide(event.currentTarget.valueAsNumber)}
      onKeyDown={() => { isKeyHeld.current = true; }} onKeyUp={letGo}
      onChange={() => { if (!isKeyHeld.current) onSlideEnd(); }}
      onPointerUp={letGo} onPointerCancel={letGo} onBlur={letGo}
    />
  );
};

/** An angle with a slider for the hand and a number for the head. What is no number leaves the angle as it was. */
export const RangeField = (props: RangeFieldProps): JSX.Element => {
  const { label, amount, span, limits, words, note, disabled = false, onSlide, onSlideEnd, onType } = props;
  const id = useId();
  const commit = (event: JSX.TargetedEvent<HTMLInputElement>): void => {
    const typed = readDegrees(event.currentTarget.value, limits) ?? amount;
    event.currentTarget.value = String(typed);
    if (typed !== amount) onType(typed);
  };
  return (
    <div class="range" role="group" aria-label={label}>
      <span aria-hidden="true">{label}</span>
      <label class="control stepper-field range-number">
        <input type="number" step="any" min={limits.min} max={limits.max} value={amount} disabled={disabled} aria-label={`${label}, degrees`} aria-describedby={id} onChange={commit} />
        °
      </label>
      {span && <Slider {...{ label, amount, words, span, disabled, onSlide, onSlideEnd }} describedBy={id} />}
      <p class="field-hint" id={id}>{disabled ? note : [`${words}.`, note].join(' ')}</p>
    </div>
  );
};
