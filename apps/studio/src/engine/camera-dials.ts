/** The camera that an asana is drawn from, in degrees, for the tab Precise. */
import { reduce, resolveCamera, type CameraAngles, type CameraInput, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { angleOf, anglesFor, presetOf, type Angle } from './angles.js';
import { FROM_LEVEL, tenth, TURN, wayWords, withinHalfTurn, type Dial } from './dials.js';

export type CameraDial = Dial<keyof CameraAngles>;

const OWN_ANGLES = 'Its own angles';

/** The views with a name, and the one of the asana when it has none. */
export const cameraChoices = (camera: CameraInput): readonly { readonly value: Angle; readonly label: string }[] =>
  anglesFor(camera).map(({ value, label }) => ({ value, label: value === 'drawn' ? OWN_ANGLES : label }));

export const cameraOf = ({ camera = 'front' }: PoseSpecInput): CameraInput => camera;

export const chosenCamera = (asana: PoseSpecInput): Angle => angleOf(cameraOf(asana));

const azimuthWords = (azimuth: number): string => {
  if (Math.abs(azimuth) === TURN.max) return 'from the back';
  return wayWords(azimuth, 'from the front', { positive: "toward the figure's left side", negative: "toward the figure's right side" });
};

const elevationWords = (elevation: number): string => {
  if (Math.abs(elevation) === FROM_LEVEL.max) return `straight from ${elevation > 0 ? 'above' : 'below'}`;
  return wayWords(elevation, 'level', { positive: 'from above', negative: 'from below' });
};

export const cameraDials = (asana: PoseSpecInput): readonly CameraDial[] => {
  const angles = resolveCamera(cameraOf(asana));
  const [azimuth, elevation, roll] = [withinHalfTurn(angles.azimuth), tenth(angles.elevation), tenth(angles.roll)];
  return [
    { key: 'azimuth', label: 'Azimuth', amount: azimuth, span: TURN, limits: { min: -360, max: 360 }, words: azimuthWords(azimuth) },
    { key: 'elevation', label: 'Elevation', amount: elevation, span: FROM_LEVEL, limits: FROM_LEVEL, words: elevationWords(elevation) },
    {
      key: 'roll', label: 'Roll', amount: roll, span: TURN, limits: TURN,
      words: wayWords(roll, 'upright', { positive: 'to the left of the picture', negative: 'to the right of the picture' }),
    },
  ];
};

/** A camera that has a name is written by its name, so that the same view is the same content. */
const withCamera = (asana: PoseSpecInput, camera: CameraInput): PoseSpecInput =>
  reduce(asana, { type: 'set-camera', camera: presetOf(camera) ?? camera });

export const cameraTurned = (asana: PoseSpecInput, key: CameraDial['key'], value: number): PoseSpecInput =>
  withCamera(asana, { ...resolveCamera(cameraOf(asana)), [key]: value });

/** The view of the asana itself is a choice, too, and changes nothing. */
export const cameraChosen = (asana: PoseSpecInput, chosen: Angle): PoseSpecInput =>
  anglesFor(cameraOf(asana)).filter(({ value }) => value === chosen).reduce((seen, { camera }) => withCamera(seen, camera), asana);
