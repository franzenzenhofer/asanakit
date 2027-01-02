import type { JSX } from 'preact';
import { useId, useRef } from 'preact/hooks';
import { Icon } from '../../ui/icon.js';
import type { UsedTicks } from './use-ticks.js';

interface NewSheetRowProps extends Pick<UsedTicks, 'fresh' | 'nameNew' | 'toggleNew'> {
  /** Why it cannot be made yet. */
  readonly error: string | undefined;
}

/** A tick, and the name of the new sheet beside it. Typing the name is enough. */
export const NewSheetRow = ({ fresh: { name, isTicked }, nameNew, toggleNew, error }: NewSheetRowProps): JSX.Element => {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const toggle = (): void => {
    toggleNew();
    if (!isTicked) input.current?.focus();
  };
  return (
    <div class="save-new">
      <label class="check-row">
        <span class="check">
          <input class="well" type="checkbox" checked={isTicked} onChange={toggle} />
          <Icon name="check" />
        </span>
        New sheet
      </label>
      <input
        ref={input} class="control" type="text" aria-label="Name of the new sheet" placeholder="Name" value={name} autocomplete="off" enterkeyhint="done"
        aria-invalid={error !== undefined} aria-describedby={id} onInput={(event) => nameNew(event.currentTarget.value)}
      />
      <p class="field-error" id={id} aria-live="polite">{error}</p>
    </div>
  );
};
