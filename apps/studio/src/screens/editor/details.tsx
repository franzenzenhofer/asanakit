import type { JSX } from 'preact';
import { NameField } from '../builder/name-field.js';
import type { PanelProps } from './panel.js';

/** On a phone the keyboard goes away with the focus. */
const leaveField = (): void => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

/** What the asana says about itself. */
export const Details = ({ session, state: { document: { name } } }: PanelProps): JSX.Element => (
  <NameField label="Name of this asana" name={name} session={session} rename={(asana, to) => ({ ...asana, name: to })} onEnter={leaveField} />
);
