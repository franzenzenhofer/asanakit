import type { JSX } from 'preact';
import { useMemo, type Dispatch, type StateUpdater } from 'preact/hooks';
import { anglesFor, lookFrom, turnedTo, type Look } from '../../engine/angles.js';
import { isDrawnWrong } from '../../engine/drawing-check.js';
import { Figure } from '../../ui/figure.js';
import { MessagePlace } from '../../ui/message.js';
import { Segmented } from '../../ui/segmented.js';
import type { OpenAsana } from './open-asana.js';
import { use3d, View3d } from './view-3d.js';
import { DRAWN_WRONG, FAULT_3D, kindWords, partsOf, practiceLine, STATUS_3D, type Part } from './words.js';

const WAYS = [{ value: '2d', label: '2D' }, { value: '3d', label: '3D' }] as const;

/** The switch, and beside it what 3D is doing, so nothing moves when that changes. */
const WaySwitch = ({ state, turnOn, turnOff }: ReturnType<typeof use3d>): JSX.Element => (
  <div class="way-switch">
    <Segmented
      label="Show the figure in"
      choices={WAYS}
      chosen={state.step === 'off' ? '2d' : '3d'}
      onChoose={(way) => (way === '3d' ? turnOn() : turnOff())}
    />
    <p role="status">{STATUS_3D[state.step]}</p>
  </div>
);

interface StageProps {
  readonly asana: OpenAsana;
  /** From where it is seen. The page has it, because Export shows the same. */
  readonly look: Look;
  readonly setLook: Dispatch<StateUpdater<Look>>;
}

/** The large figure, and from where it is seen. It begins as the asana is meant to be seen. The drawing stays until 3D is there. */
export const Stage = ({ asana: { origin, view }, look, setLook }: StageProps): JSX.Element => {
  const { pose, pose: { camera: own } } = view;
  const in3d = use3d();
  const { state, turnOn, turnOff } = in3d;
  const isWrong = useMemo(() => origin === 'library' && isDrawnWrong(pose), [origin, pose]);
  const { value: angle, camera } = lookFrom(own, look);
  const fault = state.step === 'off' ? state.fault : undefined;
  return (
    <section class="asana-stage" aria-label="Figure" aria-busy={state.step === 'loading'}>
      {isWrong && <MessagePlace message={{ text: DRAWN_WRONG, tone: 'error', actions: [] }} />}
      {state.step === 'on'
        ? <View3d create={state.create} view={view} camera={camera} onTurn={(to) => setLook((before) => turnedTo(own, before, to))} onFault={turnOff} />
        : <Figure view={{ ...view, camera }} place="stage" caption="beside" sideKey />}
      <WaySwitch {...in3d} />
      <MessagePlace message={fault && { text: FAULT_3D[fault], tone: 'error', actions: [{ label: 'Retry', run: turnOn }] }} />
      <Segmented label="Seen from" choices={anglesFor(own, look.turned)} chosen={angle} onChoose={(value) => setLook({ ...look, angle: value })} />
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
export const Reading = ({ pose }: { readonly pose: OpenAsana['view']['pose'] }): JSX.Element => {
  const [kind, practice] = [kindWords(pose), practiceLine(pose)];
  return (
    <section class="asana-reading" aria-label="How to do it">
      {kind !== undefined && <h2>{kind}</h2>}
      {practice !== '' && <p>{practice}</p>}
      {pose.cues.map((cue) => <p key={cue}>{cue}</p>)}
      {partsOf(pose).map((part) => <ReadingPart key={part.title} part={part} />)}
    </section>
  );
};
