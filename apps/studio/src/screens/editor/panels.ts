import { Choose } from './choose.js';
import { Details } from './details.js';
import { Move } from './move.js';
import type { Panel } from './panel.js';
import { Precise } from './precise.js';

/**
 * The parts of the panel in the order of their tabs: what most people come for is the first one. Each is one file and one line here,
 * and it gets its line when it can do something.
 */
export const PANELS = {
  move: { label: 'Move', Content: Move },
  choose: { label: 'Choose', Content: Choose },
  details: { label: 'Details', Content: Details },
  precise: { label: 'Precise', Content: Precise },
} as const satisfies Record<string, Panel>;

export type PanelName = keyof typeof PANELS;

/** Open when the editor opens, so that the first pull needs no tap before it. */
export const FIRST_PANEL: PanelName = 'move';

export const TABS = (Object.keys(PANELS) as PanelName[]).map((value) => ({ value, label: PANELS[value].label }));
