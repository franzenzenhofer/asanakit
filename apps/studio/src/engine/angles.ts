/**
 * From where a teacher can look at an asana: the six views of the design, the one of the asana itself when it is none of
 * them, and the one that was found by turning the figure in 3D. The drawing and the 3D figure are seen from the same one.
 */
import { resolveCamera, type CameraAngles, type CameraInput } from '@franzenzenhofer/asanakit-engine';

const LABELS = {
  front: 'Front', back: 'Back', left: 'Left', right: 'Right', 'three-quarter': '3/4', top: 'Top',
} as const;

type Preset = keyof typeof LABELS;

/** `drawn`: a camera that somebody turned by hand for this asana. `turned`: one that the teacher found now, in 3D. */
export type Angle = Preset | 'drawn' | 'turned';

export interface NamedAngle {
  readonly value: Angle;
  readonly label: string;
  readonly camera: CameraInput;
}

/** What the teacher has chosen so far. With nothing chosen the asana is seen as its own camera sees it. */
export interface Look {
  readonly angle?: Angle;
  /** Stays when another angle is chosen, so there is a way back to it. */
  readonly turned?: CameraAngles;
}

const PRESETS = Object.keys(LABELS) as readonly Preset[];

const WHOLE_TURN = 360;

export const isSameView = (one: CameraInput, other: CameraInput): boolean => {
  const [a, b] = [resolveCamera(one), resolveCamera(other)];
  return (a.azimuth - b.azimuth) % WHOLE_TURN === 0 && a.elevation === b.elevation && a.roll === b.roll;
};

/** The name of this view. Undefined for one that has none. */
export const presetOf = (camera: CameraInput): Preset | undefined => PRESETS.find((preset) => isSameView(preset, camera));

export const angleOf = (camera: CameraInput): Angle => presetOf(camera) ?? 'drawn';

/** The views to choose from. The one of the asana is among them, so there is always a way back to it. */
export const anglesFor = (own: CameraInput, turned?: CameraAngles): readonly NamedAngle[] => [
  ...(angleOf(own) === 'drawn' ? [{ value: 'drawn' as const, label: 'As drawn', camera: own }] : []),
  ...PRESETS.map((value) => ({ value, label: LABELS[value], camera: value })),
  ...(turned === undefined ? [] : [{ value: 'turned' as const, label: 'As turned', camera: turned }]),
];

/** `own` is the camera of the asana. An angle it no longer has, because another tab changed it, counts as none. */
export const lookFrom = (own: CameraInput, { angle, turned }: Look): Pick<NamedAngle, 'value' | 'camera'> =>
  anglesFor(own, turned).find(({ value }) => value === angle) ?? { value: angleOf(own), camera: own };

/** The camera for a step that is made from what is seen. None while that is how the asana is drawn, so the step follows the asana. */
export const movedCamera = (own: CameraInput, look: Look): CameraInput | undefined => {
  const { camera } = lookFrom(own, look);
  return isSameView(own, camera) ? undefined : camera;
};

/** A hand turned the figure to this camera. One that has a name already gets no second one. */
export const turnedTo = (own: CameraInput, before: Look, camera: CameraAngles): Look => {
  const known = anglesFor(own).find((named) => isSameView(named.camera, camera));
  return known === undefined ? { angle: 'turned', turned: camera } : { ...before, angle: known.value };
};

/** One press of a key, in degrees. */
const KEY_STEP = 15;
const STRAIGHT_UP = 90;

const KEYS: Readonly<Record<string, readonly [around: number, up: number]>> = {
  ArrowRight: [KEY_STEP, 0], ArrowLeft: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP],
};

/** Above -180 and up to 180, as the viewer counts. */
export const withinTurn = (degrees: number): number => WHOLE_TURN / 2 - ((((WHOLE_TURN / 2 - degrees) % WHOLE_TURN) + WHOLE_TURN) % WHOLE_TURN);

/** Where the camera is after this key. Undefined when the key does not turn anything. */
export const nextTurn = (key: string, from: CameraInput): CameraAngles | undefined => {
  const step = KEYS[key];
  if (step === undefined) return undefined;
  const { azimuth, elevation, roll } = resolveCamera(from);
  return {
    azimuth: withinTurn(azimuth + step[0]),
    elevation: Math.min(STRAIGHT_UP, Math.max(-STRAIGHT_UP, elevation + step[1])),
    roll,
  };
};
