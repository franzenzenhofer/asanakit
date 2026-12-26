/** The picture of an asana that goes into a file. */
import { renderSvg, resolveCamera } from '@franzenzenhofer/asanakit-engine';
import { seenPose, type Size, type StyledView } from './render.js';

/** In CSS pixels. The proportions are those that the engine gives every picture of a pose. */
export const PICTURE: Size = { width: 600, height: 800 };

/** A picture that leaves the Studio: from the angle, on the side and in the style that are seen, in the colours of the style and on its paper. */
export const asanaPicture = (view: StyledView): string => {
  const { style } = view;
  const pose = seenPose(view);
  return renderSvg(pose, { ...PICTURE, style, camera: resolveCamera(pose.camera) });
};
