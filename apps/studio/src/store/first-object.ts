import { signal } from '@preact/signals';

/**
 * Whether this is a browser tab on an iPhone or iPad, where Safari deletes what a site has stored after seven days of use
 * without a tap on that site: https://webkit.org/tracking-prevention/. Only there has a page the property `standalone`, true on
 * the home screen and false in a tab, so nobody has to guess from the name that the browser gives itself.
 */
export const isInTab = (): boolean => (navigator as { readonly standalone?: boolean }).standalone === false;

/** Whether the way to the home screen is still to be shown. It waits for a page to look at, and never comes while somebody edits. */
export const invitation = signal(false);

/** To be called when objects were added. Only the first ones of a device are a reason to invite. */
export const objectsAdded = ({ areFirst }: { readonly areFirst: boolean }): void => {
  if (areFirst && isInTab()) invitation.value = true;
};
