import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { anglesFor, lookFrom, type Look } from '../../engine/angles.js';
import { completePose } from '../../engine/work.js';
import type { Session, SessionState } from '../../store/session.js';
import { Figure } from '../../ui/figure.js';
import { Segmented } from '../../ui/segmented.js';
import { HoldButton } from './hold-button.js';

interface EditorStageProps {
  readonly session: Session<'pose'>;
  readonly state: SessionState<'pose'>;
}

/**
 * The figure as it is now, from where it is seen, and the original for comparison, from the same angle and in the same frame:
 * only what is different moves. This is the only place in the editor that draws the asana.
 */
export const EditorStage = ({ session: { base }, state: { document } }: EditorStageProps): JSX.Element => {
  const [look, setLook] = useState<Look>({});
  const [isHeld, setHeld] = useState(false);
  const pose = useMemo(() => completePose(document), [document]);
  const original = useMemo(() => base && completePose(base), [base]);
  const { value: angle, camera } = lookFrom(pose.camera, look);
  const [shown, other] = isHeld && original !== undefined ? [original, pose] : [pose, original];
  return (
    <section class="editor-stage" aria-label="Figure">
      <Figure view={{ pose: shown, camera }} place="stage" caption="beside" sideKey inTurnWith={other && { pose: other, camera }} />
      <p class="visually-hidden" role="status">{shown === original && `You see the original, ${original.name}.`}</p>
      <div class="editor-view">
        <Segmented label="Seen from" choices={anglesFor(pose.camera)} chosen={angle} onChoose={(value) => setLook({ ...look, angle: value })} />
        {original !== undefined && <HoldButton isHeld={isHeld} onHold={() => setHeld(true)} onRelease={() => setHeld(false)} />}
      </div>
    </section>
  );
};
