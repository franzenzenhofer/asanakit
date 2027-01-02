import type { ComponentChildren, JSX } from 'preact';
import type { Dispatch, StateUpdater } from 'preact/hooks';
import { anglesFor, lookFrom, turnedTo, type Look } from '../../engine/angles.js';
import { Figure } from '../../ui/figure.js';
import { Segmented } from '../../ui/segmented.js';
import type { OpenAsana } from './open-asana.js';
import { MuscleKey, StyleSwitch } from './style-switch.js';
import { use3d, View3d } from './view-3d.js';
import { WayFault, WaySwitch } from './way-switch.js';
import { kindWords, partsOf, practiceLine, type Part } from './words.js';

interface StageProps {
  readonly asana: OpenAsana;
  /** From where it is seen. The page has it, because Export shows the same. */
  readonly look: Look;
  readonly setLook: Dispatch<StateUpdater<Look>>;
  /** On a laptop the angles stand beside the choice of 2D and 3D, and the styles below both. */
  readonly isWide: boolean;
}

/** The large figure, and from where it is seen. It begins as the asana is meant to be seen. The drawing stays until 3D is there. */
export const Stage = ({ asana: { view }, look, setLook, isWide }: StageProps): JSX.Element => {
  const own = view.pose.camera;
  const { style } = view;
  const in3d = use3d();
  const { state, turnOff } = in3d;
  const { value: angle, camera } = lookFrom(own, look);
  return (
    <section class="asana-stage" aria-label="Figure" aria-busy={state.step === 'loading'}>
      {state.step === 'on' && style !== undefined
        ? <View3d create={state.create} view={{ ...view, style }} camera={camera} onTurn={(to) => setLook((before) => turnedTo(own, before, to))} onFault={turnOff} />
        : <Figure view={{ ...view, camera }} place="stage" caption="beside" sideKey />}
      <MuscleKey view={view} />
      <WaySwitch {...in3d} />
      <WayFault {...in3d} />
      {!isWide && <StyleSwitch view={view} />}
      <Segmented label="Seen from" choices={anglesFor(own, look.turned)} chosen={angle} onChoose={(value) => setLook({ ...look, angle: value })} />
      {isWide && <StyleSwitch view={view} />}
    </section>
  );
};

const ReadingPart = ({ part: { title, lines } }: { readonly part: Part }): JSX.Element => (
  <>
    <h2>{title}</h2>
    {lines.map((line) => <p key={line}>{line}</p>)}
  </>
);

/** Facts and cues. What the asana does not say has no place here. */
const Reading = ({ pose }: { readonly pose: OpenAsana['view']['pose'] }): JSX.Element => {
  const [kind, practice] = [kindWords(pose), practiceLine(pose)];
  return (
    <section class="asana-reading" aria-label="How to do it">
      {kind !== undefined && <h2>{kind}</h2>}
      {practice !== '' && <p>{practice}</p>}
      {pose.cues.map((cue) => <p key={cue} class="asana-cue">{cue}</p>)}
      {partsOf(pose).map((part) => <ReadingPart key={part.title} part={part} />)}
    </section>
  );
};

interface WordsProps {
  readonly pose: OpenAsana['view']['pose'];
  /** What stands below the words where there is room beside the figure. */
  readonly children: ComponentChildren;
}

export const Words = ({ pose, children }: WordsProps): JSX.Element => (
  <div class="asana-words">
    <Reading pose={pose} />
    {children}
  </div>
);
