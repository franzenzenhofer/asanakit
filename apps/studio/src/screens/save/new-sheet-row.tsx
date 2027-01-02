import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { Icon } from '../../ui/icon.js';
import type { UsedTicks } from './use-ticks.js';

interface NewSheetRowProps extends Pick<UsedTicks, 'fresh' | 'nameNew' | 'toggleNew'> {
  /** The key "done" of the keyboard, which does the same as the button. */
  readonly onDone: () => void;
}

/** The name of a new sheet. A plus stands before it, and with the first letter a tick, already on. */
export const NewSheetRow = ({ fresh: { name, isTicked }, nameNew, toggleNew, onDone }: NewSheetRowProps): JSX.Element => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div class="save-row save-new">
      {name.trim() === ''
        ? <span class="save-plus" onClick={() => input.current?.focus()}><Icon name="plus" /></span>
        : (
          <label class="check">
            <input class="well" type="checkbox" aria-label="New sheet" checked={isTicked} onChange={toggleNew} />
            <Icon name="check" />
          </label>
        )}
      <input
        ref={input} class="control" type="text" aria-label="Name of the new sheet" placeholder="New sheet" value={name} autocomplete="off" enterkeyhint="done"
        onInput={({ currentTarget }) => nameNew(currentTarget.value)} onKeyDown={({ key, isComposing }) => { if (key === 'Enter' && !isComposing) onDone(); }}
      />
    </div>
  );
};
