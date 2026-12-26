import { computed, signal } from '@preact/signals';
import { chosenFrom, type SettingsReading } from '../engine/settings.js';
import type { StoreFault } from './faults.js';
import { follow, type Answer } from './follow.js';
import { onNews } from './news.js';
import { settingsRecord } from './settings.js';

/** What the record says, and why it could not be read the last time. Without a record that was read there is only the fault. */
export type Chosen = (SettingsReading & { readonly fault?: StoreFault }) | { readonly fault: StoreFault };

const current = signal<Chosen>();

/** Undefined until the store has answered. There may be no settings in it: then nothing takes their place. */
export const chosen = computed(() => current.value);

/** By itself, so that no figure is drawn again because of the paper. Without it a figure outside a sheet is not drawn. */
export const chosenStyle = computed(() => {
  const now = current.value;
  if (now === undefined || !('settings' in now)) return undefined;
  const { style } = now.settings;
  return style;
});

let readAgain = (): void => undefined;

/** After a fault. */
export const retrySettings = (): void => readAgain();

/** What was read in this visit stays when the store fails later: somebody did choose it. */
const after = (before: Chosen | undefined, answer: Answer<unknown>): Chosen =>
  ('value' in answer ? chosenFrom(answer.value) : { ...before, fault: answer.fault });

/** Call it once at the start of a page. It goes on with every change, whichever tab made it. */
export const watchSettings = (): void => {
  follow({
    load: settingsRecord,
    onNews: (listener) => {
      readAgain = listener;
      return onNews(listener);
    },
    show: (answer) => {
      current.value = after(current.value, answer);
    },
  });
};
