/** What a figure says to somebody who cannot see it. */
import { resolveCamera, type CameraInput } from '@franzenzenhofer/asanakit-engine';
import { seenPose, type FigureView } from './render.js';
import { sentence, sideWords, spokenStep, type StepWords } from './step-words.js';

/** `beside`: the name stands next to the figure, and nobody wants to hear it twice. */
export type FigureCaption = 'beside' | StepWords;

/** Going around the figure toward its left, one for each eighth of the circle. */
const AROUND = [
  'front view', 'view from the front left', 'view from the left', 'view from the back left',
  'back view', 'view from the back right', 'view from the right', 'view from the front right',
] as const;
const EIGHTH = 360 / AROUND.length;

/** From this elevation on, in degrees, the camera sees the figure from above more than from any side. */
const OVERHEAD = 60;
/** Below this one it is as good as at eye level. */
const RAISED = 20;

/** From the angles and not from the name of a preset, so a camera that was turned by hand has words too. */
export const viewWords = (camera: CameraInput | undefined): string => {
  const { azimuth, elevation } = resolveCamera(camera);
  const height = elevation > 0 ? 'above' : 'below';
  if (Math.abs(elevation) >= OVERHEAD) return `view from ${height}`;
  const around = AROUND.at(Math.round(azimuth / EIGHTH) % AROUND.length) as string;
  return Math.abs(elevation) < RAISED ? around : `${around} and a little from ${height}`;
};

/** Without a caption the figure stands alone, and its name is part of what it says. */
export const figureWords = (figure: FigureView, caption?: FigureCaption): string => {
  const { pose, side = pose.shows } = figure;
  const view = viewWords(seenPose(figure).camera);
  if (typeof caption === 'object') return spokenStep(caption, view);
  const seen = [view, ...sideWords(side === undefined ? [] : [side])];
  return sentence(caption === 'beside' ? seen : [pose.name, ...seen]);
};
