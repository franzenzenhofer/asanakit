import type { JSX } from 'preact';
import type { DocumentKind } from '../../engine/documents.js';
import type { Session, SessionState } from '../../store/session.js';
import { Button } from '../../ui/button.js';

interface UndoRedoProps<Kind extends DocumentKind> {
  readonly session: Session<Kind>;
  readonly state: SessionState<Kind>;
}

export const UndoRedo = <Kind extends DocumentKind>({ session, state: { canUndo, canRedo } }: UndoRedoProps<Kind>): JSX.Element => (
  <>
    <Button kind="quiet" atLimit={!canUndo} onClick={() => session.undo()}>Undo</Button>
    <Button kind="quiet" atLimit={!canRedo} onClick={() => session.redo()}>Redo</Button>
  </>
);
