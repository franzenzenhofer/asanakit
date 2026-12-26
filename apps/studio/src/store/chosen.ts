import { computed, signal } from '@preact/signals';
import { chosenFrom, INITIAL_SETTINGS, type ChosenSettings } from '../engine/settings.js';
import type { StoreFault } from './faults.js';
import { follow } from './follow.js';
import { onNews } from './news.js';
import { settingsRecord } from './settings.js';

export interface Chosen extends ChosenSettings {
  /** The store could not say what was chosen. The settings are the last ones that were read, or those of a new device. */
  readonly fault?: StoreFault;
}

const current = signal<Chosen>();

/** The settings, for whatever is on the screen. Undefined until the store has answered: a figure waits for its style. */
export const chosen = computed(() => current.value);

/** By itself, so that no figure is drawn again because of the paper. */
export const chosenStyle = computed(() => {
  const { style } = current.value?.settings ?? {};
  return style;
});

/** Call it once at the start of a page. It goes on with every change, whichever tab made it. */
export const watchSettings = (): void => {
  follow({
    load: settingsRecord,
    onNews,
    show: (answer) => {
      current.value = 'value' in answer ? chosenFrom(answer.value) : { settings: current.value?.settings ?? INITIAL_SETTINGS, fault: answer.fault };
    },
  });
};
