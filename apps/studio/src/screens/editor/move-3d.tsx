import { type Signal, useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { turnedView, type PulledView } from '../../engine/dots.js';
import type { Session } from '../../store/session.js';
import { useShownSize } from '../../ui/use-shown-size.js';
import { View3d, type View3dProps } from '../asana/view-3d.js';
import { PullDots } from './pull-dots.js';
import type { Moving } from './use-moving.js';

interface Dots3dProps extends Pick<View3dProps, 'view' | 'camera'> {
  readonly seen: Signal<PulledView | undefined>;
  readonly session: Session<'pose'>;
  readonly moving: Moving;
}

/** On their own, because they are drawn again with every picture of a turn and the figure below is not. */
const Dots3d = ({ seen, view, camera, session, moving }: Dots3dProps): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  return <PullDots place={place} size={useShownSize(place)} view={seen.value} seenFrom={camera} pose={view.pose} session={session} moving={moving} />;
};

interface Move3dProps extends Omit<View3dProps, 'onDraw'> {
  readonly session: Session<'pose'>;
  /** Only while parts of the body can be pulled. */
  readonly moving: Moving | undefined;
}

/**
 * The figure in 3D with the same dots as the drawing. A finger on a dot pulls in the plane of the picture; beside the dots it turns the
 * camera when it starts sideways, and scrolls the page when it starts upward or downward, as on the page of an asana.
 */
export const Move3d = ({ session, moving, ...props }: Move3dProps): JSX.Element => {
  const { view, camera } = props;
  const seen = useSignal<PulledView>();
  return (
    <>
      <View3d {...props} onDraw={(viewer) => { seen.value = turnedView(viewer, view.pose); }} />
      {moving && <Dots3d seen={seen} view={view} camera={camera} session={session} moving={moving} />}
    </>
  );
};
