import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { anglesFor, lookFrom, type Look } from '../../engine/angles.js';
import type { FigureView } from '../../engine/render.js';
import { completePose } from '../../engine/work.js';
import { chosenStyle } from '../../store/chosen.js';
import type { Session, SessionState } from '../../store/session.js';
import { Figure } from '../../ui/figure.js';
import { Segmented } from '../../ui/segmented.js';
import { HoldButton } from './hold-button.js';
import { Move2d, useRoomToPull } from './move-2d.js';
import type { Moving } from './use-moving.js';

interface EditorStageProps {
  readonly session: Session<'pose'>;
  readonly state: SessionState<'pose'>;
  /** Only while parts of the body can be pulled. */
  readonly moving: Moving | undefined;
}

/**
 * The figure as it is now, from where it is seen, and the original for comparison, from the same angle and in the same frame:
 * only what is different moves. This is the only place in the editor that draws the asana.
 */
export const EditorStage = ({ session, state: { document }, moving }: EditorStageProps): JSX.Element => {
  const { base } = session;
  const [look, setLook] = useState<Look>({});
  const [isHeld, setHeld] = useState(false);
  const pose = useMemo(() => completePose(document), [document]);
  const original = useMemo(() => base && completePose(base), [base]);
  const { value: angle, camera } = lookFrom(pose.camera, look);
  const shown = isHeld && original !== undefined ? original : pose;
  const style = chosenStyle.value;
  const view: FigureView = { pose: shown, camera };
  // The same for the asana and its original, so nothing jumps when one takes the place of the other, or with another tab.
  const room = useRoomToPull(style && { pose, camera, style }, original && style && { pose: original, camera, style }, moving);
  return (
    <section class="editor-stage" aria-label="Figure">
      <div class="editor-figure">
        <Figure view={view} place="stage" caption="beside" sideKey room={room} />
        {moving && !isHeld && style && room && <Move2d view={{ ...view, style }} room={room} session={session} moving={moving} />}
      </div>
      <p class="visually-hidden" role="status">{shown === original && `You see the original, ${original.name}.`}</p>
      <div class="editor-view">
        <Segmented label="Seen from" choices={anglesFor(pose.camera)} chosen={angle} onChoose={(value) => setLook({ ...look, angle: value })} />
        {original !== undefined && <HoldButton isHeld={isHeld} onHold={() => setHeld(true)} onRelease={() => setHeld(false)} />}
      </div>
    </section>
  );
};
