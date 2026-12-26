import type { ComponentType } from 'preact';
import type { Session, SessionState } from '../../store/session.js';

/** What every part of the panel gets. It changes the asana through the session and through nothing else. */
export interface PanelProps {
  readonly session: Session<'pose'>;
  readonly state: SessionState<'pose'>;
}

export interface Panel {
  readonly label: string;
  readonly Content: ComponentType<PanelProps>;
}
