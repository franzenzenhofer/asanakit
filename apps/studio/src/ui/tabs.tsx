import type { ComponentChildren, JSX } from 'preact';
import { useId } from 'preact/hooks';
import type { Choice } from './choice.js';
import { StripRow } from './strip-row.js';
import { nextInStrip } from './strip.js';

interface TabsProps<Value extends string> {
  readonly label: string;
  readonly tabs: readonly Omit<Choice<Value>, 'disabled'>[];
  readonly chosen: Value;
  readonly onChoose: (value: Value) => void;
  /** The panel of the chosen tab. */
  readonly children: ComponentChildren;
}

/** Only the chosen tab is in the tab order; the arrow keys, Home and End lead to the others and open them. */
const openTabByKey = (event: JSX.TargetedKeyboardEvent<HTMLDivElement>): void => {
  const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
  const next = nextInStrip(event.key, tabs.findIndex((tab) => tab.ariaSelected === 'true'), tabs.length);
  if (next === undefined) return;
  event.preventDefault();
  tabs[next]?.focus();
  tabs[next]?.click();
};

/** Panels of which one is shown. */
export const Tabs = <Value extends string>({ label, tabs, chosen, onChoose, children }: TabsProps<Value>): JSX.Element => {
  const id = useId();
  return (
    <div class="tabs">
      <StripRow role="tablist" label={label} chosen={chosen} onKeyDown={openTabByKey}>
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={`${id}-${tab.value}`}
            class="strip-item"
            aria-selected={tab.value === chosen}
            aria-controls={`${id}-panel`}
            tabIndex={tab.value === chosen ? 0 : -1}
            onClick={() => onChoose(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </StripRow>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${chosen}`}>{children}</div>
    </div>
  );
};
