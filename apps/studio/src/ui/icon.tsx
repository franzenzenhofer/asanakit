import { h, type JSX } from 'preact';
import { ICON_SHAPES } from './icon-shapes.js';

export type IconName = keyof typeof ICON_SHAPES;

/** Decoration: the control around it carries the name. */
export const Icon = ({ name }: { readonly name: IconName }): JSX.Element => (
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    {ICON_SHAPES[name].map(([tag, attributes], index) => h(tag, { key: index, ...attributes }))}
  </svg>
);
