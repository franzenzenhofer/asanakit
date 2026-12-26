/** From where a teacher can look at an asana: the six views of the design, and the one of the asana itself when it is none of them. */
import { resolveCamera, type CameraInput } from '@franzenzenhofer/asanakit-engine';

const LABELS = {
  front: 'Front', back: 'Back', left: 'Left', right: 'Right', 'three-quarter': '3/4', top: 'Top',
} as const;

type Preset = keyof typeof LABELS;

/** `drawn`: a camera that somebody turned by hand for this asana. */
export type Angle = Preset | 'drawn';

const PRESETS = Object.keys(LABELS) as readonly Preset[];

const isSame = (one: CameraInput, other: CameraInput): boolean => {
  const [a, b] = [resolveCamera(one), resolveCamera(other)];
  return a.azimuth === b.azimuth && a.elevation === b.elevation && a.roll === b.roll;
};

export const angleOf = (camera: CameraInput): Angle => PRESETS.find((preset) => isSame(preset, camera)) ?? 'drawn';

/** The views to choose from. The one of the asana is among them, so there is always a way back to it. */
export const anglesFor = (camera: CameraInput): readonly { readonly value: Angle; readonly label: string }[] => [
  ...(angleOf(camera) === 'drawn' ? [{ value: 'drawn' as const, label: 'As drawn' }] : []),
  ...PRESETS.map((value) => ({ value, label: LABELS[value] })),
];

/** `own` is the camera of the asana. */
export const cameraAt = (angle: Angle, own: CameraInput): CameraInput => (angle === 'drawn' ? own : angle);
