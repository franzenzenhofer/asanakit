/** The 3D figure of a pose. The viewer and three.js, which it needs, are loaded only when somebody asks for 3D. */
import {
  DEFAULT_STYLE_ID, resolveCamera, solvePose, STYLES,
  type CameraAngles, type CameraInput, type Skeleton, type Style, type StyleId,
} from '@franzenzenhofer/asanakit-engine';
import type { createViewer, FigureOptions, Viewer } from '@franzenzenhofer/asanakit-three/viewer';
import type { FigureView } from './render.js';

export type { CameraAngles, CameraInput, Viewer };
export { resolveCamera };

export type CreateViewer = typeof createViewer;

export const loadViewer = async (): Promise<CreateViewer> => (await import('@franzenzenhofer/asanakit-three/viewer')).createViewer;

/** What is paper in the style is the page here, as in the drawings. The figure keeps every colour of its style. */
const styleOn = (paper: string, id: StyleId): Style => {
  const { [id]: tokens } = STYLES;
  const { background, head } = tokens;
  return { ...tokens, background: paper, head: { ...head, fill: head.fill === background ? paper : head.fill } };
};

/** `paper` is the colour of the page. The scene is no part of the page and cannot read its style sheets. */
export const figureIn3d = (
  { pose, style = DEFAULT_STYLE_ID }: Pick<FigureView, 'pose' | 'style'>, paper: string,
): { readonly skeleton: Skeleton; readonly options: FigureOptions } => ({
  skeleton: solvePose(pose),
  options: { ...pose.muscles, props: pose.props, style: styleOn(paper, style) },
});

/** After the words for the direction, which stay the same for a whole eighth of the circle. */
export const turnWords = (camera: CameraInput): string => {
  const { azimuth, elevation } = resolveCamera(camera);
  const height = elevation === 0 ? '' : `, from ${Math.abs(elevation)} degrees ${elevation > 0 ? 'above' : 'below'}`;
  return `Turned ${Math.abs(azimuth)} degrees${height}.`;
};
