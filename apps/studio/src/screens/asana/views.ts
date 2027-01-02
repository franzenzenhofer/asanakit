/** The ways to look at an asana. They change nothing that is stored, and begin anew with every visit. */
import { angleOf, lookFrom, type Look } from '../../engine/angles.js';
import { seenPose, type FigureView } from '../../engine/render.js';

export interface Views {
  /** From where it is seen. */
  readonly look: Look;
  /** Whether it is practised on the side that the asana does not show by itself. */
  readonly isOtherSide: boolean;
}

export const NO_VIEWS: Views = { look: {}, isOtherSide: false };

type Pose = FigureView['pose'];

export const hasMuscles = ({ muscles: { engaged, stretched } }: Pose): boolean => engaged.length + stretched.length > 0;

/** Turned over when the other side is asked for. It is another pose then, and has no hash. */
export const onSide = (view: FigureView, { isOtherSide }: Pick<Views, 'isOtherSide'>): FigureView => {
  const { pose, style } = view;
  if (!isOtherSide || pose.shows === undefined) return view;
  return { pose: seenPose({ pose, side: pose.shows === 'right' ? 'left' : 'right' }), ...(style === undefined ? {} : { style }) };
};

/** With its muscles drawn on it. The one place that knows how: today that is a style of its own. */
export const withMuscles = (view: FigureView): FigureView => ({ ...view, style: 'anatomy' });

/** Whether there is something for the key to explain. */
export const isMuscled = ({ pose, style }: FigureView): boolean => style === 'anatomy' && hasMuscles(pose);

/** As it is on the screen, which is also what its picture files show. `view` is on its side already. */
export const seenView = (view: FigureView, look: Look, { muscles }: { readonly muscles: boolean }): FigureView => {
  const { pose, style } = view;
  const seen = { ...view, camera: lookFrom(pose.camera, look).camera };
  return muscles && style !== undefined && hasMuscles(pose) ? withMuscles(seen) : seen;
};

export const isFromBehind = (pose: Pose, look: Look): boolean => lookFrom(pose.camera, look).value === 'back';

/** From the back, and then as it was meant to be seen. That is the front for one that is meant to be seen from the back. */
export const turnedRound = (pose: Pose, look: Look): Look => {
  if (!isFromBehind(pose, look)) return { ...look, angle: 'back' };
  return { ...look, angle: angleOf(pose.camera) === 'back' ? 'front' : angleOf(pose.camera) };
};
