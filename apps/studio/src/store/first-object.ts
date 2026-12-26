import { signal } from '@preact/signals';

/**
 * Whether this is a browser tab on an iPhone or iPad, where Safari deletes what a site has stored after seven days of use
 * without a tap on that site: https://webkit.org/tracking-prevention/. Only there has a page the property `standalone`, true on
 * the home screen and false in a tab, so nobody has to guess from the name that the browser gives itself.
 */
export const isInTab = (): boolean => (navigator as { readonly standalone?: boolean }).standalone === false;

/** Set while the way to the home screen is shown. Calling it goes on with what was asked for. */
export const invitation = signal<(() => void) | undefined>();

let answer: Promise<void> | undefined;

const invite = (): Promise<void> => new Promise((goOn) => {
  invitation.value = (): void => {
    invitation.value = undefined;
    answer = undefined;
    goOn();
  };
});

/**
 * To be waited for before a new object is stored. The home screen has a storage of its own, and what was made in the tab does
 * not move along, so the way there is shown before the first object and not after it. `count` says how many there are.
 */
export const beforeNewObject = async (count: () => Promise<number>): Promise<void> => {
  if (!isInTab() || await count() > 0) return;
  answer ??= invite();
  await answer;
};
