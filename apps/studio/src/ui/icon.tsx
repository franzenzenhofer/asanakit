import type { JSX } from 'preact';

/** Plain strokes in a square of 20 units, as wide as the stroke token. */
const STROKES = {
  back: 'M18 10H2M8 4 2 10l6 6',
  close: 'M4 4l12 12M16 4 4 16',
  plus: 'M10 3v14M3 10h14',
  minus: 'M3 10h14',
  search: 'M8.5 2a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M13.2 13.2 18 18',
  forward: 'M7 4l6 6-6 6',
  backward: 'M13 4l-6 6 6 6',
  open: 'M4 7l6 6 6-6',
  shut: 'M4 13l6-6 6 6',
  check: 'M4 10.5l4 4 8-9',
  /** As on the button of Safari, and in its menu. */
  share: 'M10 13V2M6 5.5 10 2l4 3.5M7 8H4v10h12V8h-3',
  'add-home': 'M3 3h14v14H3zM10 6.5v7M6.5 10h7',
  settings: 'M8.3 3.9 8.6 1.5h2.8l.3 2.4 1.4.6L15 3l2 2-1.5 1.900.6 1.400 2.400.300v2.800l-2.400.300-.6 1.400L17 15l-2 2-1.900-1.500-1.400.600-.3 2.400H8.600l-.3-2.400-1.400-.6L5 17l-2-2 1.500-1.900-.6-1.400-2.400-.3V8.600l2.400-.3.6-1.400L3 5l2-2 1.900 1.500zM10 7.300a2.700 2.700 0 1 0 0 5.400a2.700 2.700 0 0 0 0-5.400',
  /** Somebody made this, or changed it. */
  person: 'M10 2.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7M3 18c0-4 3-6 7-6s7 2 7 6z',
  /** Strokes without length: their round caps are six dots. */
  grip: 'M7 4h0M7 10h0M7 16h0M13 4h0M13 10h0M13 16h0',
} as const;

export type IconName = keyof typeof STROKES;

/** Decoration: the control around it carries the name. */
export const Icon = ({ name }: { readonly name: IconName }): JSX.Element => (
  <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
    <path d={STROKES[name]} />
  </svg>
);
