import { signal } from '@preact/signals';

/** Whether the figures of the page of an asana and of the editor have their muscles on them. No setting: every visit begins without them. */
export const showsMuscles = signal(false);

export const toggleMuscles = (): void => {
  showsMuscles.value = !showsMuscles.value;
};
