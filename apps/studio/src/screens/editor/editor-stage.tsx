import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { anglesFor, lookFrom, turnedTo, type Look } from '../../engine/angles.js';
import type { PlacedContent } from '../../engine/frame.js';
import type { FigureView } from '../../engine/render.js';
import type { CameraAngles } from '../../engine/viewer.js';
import { completePose } from '../../engine/work.js';
import { chosenStyle } from '../../store/chosen.js';
import type { Session, SessionState } from '../../store/session.js';
import { Figure } from '../../ui/figure.js';
import { Segmented } from '../../ui/segmented.js';
import { use3d, type Switch3d } from '../asana/view-3d.js';
import { WayFault, WaySwitch } from '../asana/way-switch.js';
import { HoldButton } from './hold-button.js';
import { Move2d, useRoomToPull } from './move-2d.js';
import { Move3d } from './move-3d.js';
import type { Moving } from './use-moving.js';

interface EditorStageProps {
  readonly session: Session<'pose'>;
  readonly state: SessionState<'pose'>;
  /** Only while parts of the body can be pulled. */
  readonly moving: Moving | undefined;
}

interface StageFigureProps extends Pick<EditorStageProps, 'session' | 'moving'> {
  readonly view: FigureView;
  readonly room: PlacedContent | undefined;
  readonly in3d: Switch3d;
  readonly onTurn: (camera: CameraAngles) => void;
}

/** The figure, drawn or in 3D, with the dots over it while parts can be pulled. The drawing stays until 3D is there. */
const StageFigure = ({ view, room, in3d: { state, turnOff }, onTurn, session, moving }: StageFigureProps): JSX.Element => {
  const style = chosenStyle.value;
  const { camera = view.pose.camera } = view;
  if (state.step === 'on' && style !== undefined) {
    return <Move3d create={state.create} view={{ ...view, style }} camera={camera} onTurn={onTurn} onFault={turnOff} session={session} moving={moving} />;
  }
  return (
    <>
      <Figure view={view} place="stage" caption="beside" sideKey room={room} />
      {moving && style && room && <Move2d view={{ ...view, style }} room={room} session={session} moving={moving} />}
    </>
  );
};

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
  // Whoever turns the camera of the asana, in Precise or with Undo, wants to see that and not the view chosen before.
  useEffect(() => setLook({}), [JSON.stringify(pose.camera)]);
  const { value: angle, camera } = lookFrom(pose.camera, look);
  const shown = isHeld && original !== undefined ? original : pose;
  const style = chosenStyle.value;
  const in3d = use3d();
  // The same for the asana and its original, so nothing jumps when one takes the place of the other, or with another tab.
  const room = useRoomToPull(style && { pose, camera, style }, original && style && { pose: original, camera, style }, moving);
  return (
    <section class="editor-stage" aria-label="Figure" aria-busy={in3d.state.step === 'loading'}>
      <div class="editor-figure">
        <StageFigure
          view={{ pose: shown, camera }} room={room} in3d={in3d} session={session} moving={isHeld ? undefined : moving}
          onTurn={(to) => setLook((before) => turnedTo(pose.camera, before, to))}
        />
      </div>
      <p class="visually-hidden" role="status">{shown === original && `You see the original, ${original.name}.`}</p>
      <div class="editor-view">
        <Segmented label="Seen from" choices={anglesFor(pose.camera, look.turned)} chosen={angle} onChoose={(value) => setLook({ ...look, angle: value })} />
        <WaySwitch {...in3d} />
        {original !== undefined && <HoldButton isHeld={isHeld} onHold={() => setHeld(true)} onRelease={() => setHeld(false)} />}
      </div>
      <WayFault {...in3d} />
    </section>
  );
};
