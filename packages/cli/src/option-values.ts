/** From the text of an option to the value the engine takes. A text that means nothing is an error that lists what does. */
import {
  CAMERA_PRESET_IDS, type CameraAngles, type CameraInput, isCameraPresetId, isStyleId, KEYPOINT_FORMATS, type KeypointFormat,
  PAPER_IDS, type PaperId, STYLE_IDS, type StyleId,
} from '@franzenzenhofer/asanakit-engine';
import { isColor } from './raster.js';

export const parseStyle = (value: string): StyleId => {
  if (!isStyleId(value)) throw new Error(`Unknown style "${value}". Available: ${STYLE_IDS.join(', ')}`);
  return value;
};

export const parsePaper = (value: string): PaperId => {
  const paper = PAPER_IDS.find((id) => id === value);
  if (paper === undefined) throw new Error(`Unknown paper "${value}". Known: ${PAPER_IDS.join(', ')}`);
  return paper;
};

/** A renderer passes over a colour it does not know, so the mistake is caught here. */
export const parseColor = (value: string, name: string): string => {
  if (!isColor(value)) throw new Error(`--${name}: "${value}" is not a colour. Write it as #rrggbb, or by its name, such as white`);
  return value;
};

export const parseKeypointFormat = (value: string): KeypointFormat => {
  const format = KEYPOINT_FORMATS.find((id) => id === value);
  if (format === undefined) throw new Error(`Unknown keypoint format "${value}". Available: ${KEYPOINT_FORMATS.join(', ')}`);
  return format;
};

/** Longer than any side of a picture that somebody can look at or print, and short enough for every program that opens it. */
const LONGEST_SIDE = 100_000;

/** From where to where each option goes that counts something. Pixels have a second limit in a PNG, see `renderPng`. */
const COUNTED = {
  width: [1, LONGEST_SIDE],
  height: [1, LONGEST_SIDE],
  scale: [1, LONGEST_SIDE],
  columns: [1, 1000],
  /** At most so many pages. */
  pages: [1, 1000],
  /** A strip begins with one pose and ends with the other, so it has at least two frames. */
  frames: [2, 1000],
} as const satisfies Record<string, readonly [least: number, most: number]>;

export const parseCount = (value: string, name: keyof typeof COUNTED): number => {
  const [least, most] = COUNTED[name];
  const n = Number(value);
  if (!Number.isInteger(n) || n < least || n > most) throw new Error(`--${name} must be a whole number from ${least} to ${most}, got "${value}"`);
  return n;
};

/** In the order in which angles without a name are read. */
const ANGLES = ['azimuth', 'elevation', 'roll'] as const satisfies readonly (keyof CameraAngles)[];

const parseAngle = (text: string): number => {
  const angle = Number(text);
  if (text !== '' && Number.isFinite(angle)) return angle;
  throw new Error(`--camera: "${text}" is neither a view (${CAMERA_PRESET_IDS.join(', ')}) nor an angle in degrees`);
};

const angleNamed = (name: string): keyof CameraAngles => {
  const angle = ANGLES.find((known) => known === name);
  if (angle === undefined) throw new Error(`--camera: unknown key "${name}" (use ${ANGLES.join(', ')})`);
  return angle;
};

/** One part of a view: `elevation=15`, or `15` for the angle whose turn it is. */
const parsePart = (part: string, turn: number): readonly [keyof CameraAngles, number] => {
  const equals = part.indexOf('=');
  if (equals !== -1) return [angleNamed(part.slice(0, equals).trim()), parseAngle(part.slice(equals + 1).trim())];
  const angle = ANGLES[turn];
  if (angle === undefined) throw new Error(`--camera takes at most three angles: ${ANGLES.join(',')}`);
  return [angle, parseAngle(part)];
};

/** A view is a name or the angles of an orbit: `back`, `azimuth=30,elevation=15`, or `30,15`. */
export const parseCamera = (value: string): CameraInput => {
  if (isCameraPresetId(value)) return value;
  const angles = new Map<keyof CameraAngles, number>();
  let turn = 0;
  for (const part of value.split(',').map((text) => text.trim())) {
    const [angle, degrees] = parsePart(part, turn);
    if (!part.includes('=')) turn += 1;
    if (angles.has(angle)) throw new Error(`--camera: "${value}" says ${angle} twice`);
    angles.set(angle, degrees);
  }
  return Object.fromEntries(angles);
};
