import type { JSX } from 'preact';
import { turnedTo } from '../../engine/angles.js';
import type { FigureView } from '../../engine/render.js';
import { Figure } from '../../ui/figure.js';
import type { Viewing } from './use-views.js';
import { View3d, type Switch3d } from './view-3d.js';

interface AsanaFigureProps extends Pick<Viewing, 'setLook'> {
  readonly seen: FigureView;
  readonly in3d: Switch3d;
}

/** The large figure. The drawing stays until 3D is there, and both are seen from the same side. */
export const AsanaFigure = ({ seen, setLook, in3d: { state, turnOff } }: AsanaFigureProps): JSX.Element => {
  const { pose, style, camera = pose.camera } = seen;
  return (
    <section class="asana-stage" aria-label="Figure" aria-busy={state.step === 'loading'}>
      {state.step === 'on' && style !== undefined
        ? <View3d create={state.create} view={{ ...seen, style }} camera={camera} onTurn={(to) => setLook((before) => turnedTo(pose.camera, before, to))} onFault={turnOff} />
        : <Figure view={seen} place="stage" caption="beside" fills="middle" />}
    </section>
  );
};
