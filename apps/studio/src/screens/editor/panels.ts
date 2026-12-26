import { Choose } from './choose.js';
import { Details } from './details.js';
import { Move } from './move.js';
import type { Panel } from './panel.js';
import { Precise } from './precise.js';

/**
 * The parts of the panel in the order of their tabs: Choose, Move, Details, Precise. Each is one file and one line here,
 * and it gets its line when it can do something.
 */
export const PANELS = {
  choose: { label: 'Choose', Content: Choose },
  move: { label: 'Move', Content: Move },
  details: { label: 'Details', Content: Details },
  precise: { label: 'Precise', Content: Precise },
} as const satisfies Record<string, Panel>;

export type PanelName = keyof typeof PANELS;

/** Open when the editor opens: the first tab. */
export const FIRST_PANEL: PanelName = 'choose';

export const TABS = (Object.keys(PANELS) as PanelName[]).map((value) => ({ value, label: PANELS[value].label }));
