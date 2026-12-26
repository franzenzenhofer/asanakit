import type { ComponentType } from 'preact';
import type { Session, SessionState } from '../../store/session.js';
import type { Moving } from './use-moving.js';

/** The asana that is open, and its state now. */
export interface EditedAsana {
  readonly session: Session<'pose'>;
  readonly state: SessionState<'pose'>;
}

/** What every part of the panel gets. It changes the asana through the session and through nothing else. */
export interface PanelProps extends EditedAsana {
  /** What the dots of the figure and the panel of Move share. */
  readonly moving: Moving;
}

export interface Panel {
  readonly label: string;
  readonly Content: ComponentType<PanelProps>;
}
