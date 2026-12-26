/** The pictures of docs/AUTHORING.md: those of its worked example, drawn from the YAML it prints, and the common mistakes. */
import { type CameraInput, type PoseSpec, renderSvg, type StyleId } from '@franzenzenhofer/asanakit-engine';
import { SIDE_COLOURS } from './contact-sheet.js';
import { type Mistake, MISTAKES } from './guide-mistakes.js';
import { placesOf, poseInWork } from './guide.js';
import type { Svg } from './nested-svg.js';
import { CELL, type Example, strip } from './picture-strip.js';

interface Look {
  readonly camera: CameraInput;
  /** Printed above the figure. */
  readonly words: string;
  readonly style?: StyleId;
}

/** The colours a reader gets from the command the guide gives. */
const BY_SIDE = { figure: { strokeLeft: SIDE_COLOURS.left, stroke: SIDE_COLOURS.right } };

const drawn = (pose: PoseSpec, { camera, words, style = 'stick' }: Look): Svg =>
  renderSvg({ ...pose, name: words }, { ...CELL, camera, style, title: true, styleOverride: BY_SIDE });

type Draw = (name: string, pose: PoseSpec) => Example;

const threeViews: Draw = (name, pose) =>
  strip(name, (['front', 'side', 'three-quarter'] as const).map((camera) => drawn(pose, { camera, words: camera })));

/** The default figure, in the size of the command in the guide. */
const oneView = (camera?: CameraInput): Draw => (name, pose) =>
  ({ name, svg: renderSvg(pose, { width: 500, height: 400, camera: camera ?? pose.camera }), pngWidth: 500 });

/** How each picture of the worked example is drawn. Its place in the guide says of which figure. */
const EXAMPLE_PICTURES: ReadonlyMap<string, Draw> = new Map([
  ['example-first-look', threeViews],
  ['example-second-look', threeViews],
  ['example', oneView()],
  ['variation', oneView('three-quarter')],
]);

const examplePictures = (document: string): Example[] =>
  placesOf(document).flatMap(({ part, files }) => {
    const name = part.kind === 'picture' ? part.text.replace(/^authoring\/|\.png$/g, '') : '';
    const draw = EXAMPLE_PICTURES.get(name);
    return draw === undefined ? [] : [draw(name, poseInWork(files))];
  });

const mistakePicture = ({ name, wrong, correct, cameras, style = 'stick' }: Mistake): Example =>
  strip(name, [wrong, correct].flatMap((pose) => cameras.map((camera) => drawn(pose, { camera, style, words: pose.name }))));

export const guidePictures = (document: string): Example[] => [...examplePictures(document), ...MISTAKES.map(mistakePicture)];
