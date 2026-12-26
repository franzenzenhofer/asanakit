/** What a figure says to somebody who cannot see it. */
import { resolveCamera, type BodySide, type Breath, type CameraInput } from '@franzenzenhofer/asanakit-engine';
import { seenPose, type FigureView } from './render.js';

/** What a sheet says about one of its steps. */
export interface StepWords {
  /** Counted from 1, as it is printed. */
  readonly number: number;
  /** The name the sheet gives the step, when it is not that of the asana. */
  readonly label?: string;
  /** In the order in which they are practised. None for an asana without sides. */
  readonly sides: readonly BodySide[];
  /** On each side. */
  readonly hold?: { readonly breaths: number } | { readonly seconds: number };
  readonly breath?: Breath;
  readonly note?: string;
}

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

const BREATH_WORDS = {
  inhale: 'inhale', exhale: 'exhale', hold: 'hold the breath', free: 'breathe freely',
} as const satisfies Record<Breath, string>;

/** From the angles and not from the name of a preset, so a camera that was turned by hand has words too. */
export const viewWords = (camera: CameraInput | undefined): string => {
  const { azimuth, elevation } = resolveCamera(camera);
  const height = elevation > 0 ? 'above' : 'below';
  if (Math.abs(elevation) >= OVERHEAD) return `view from ${height}`;
  const around = AROUND.at(Math.round(azimuth / EIGHTH) % AROUND.length) as string;
  return Math.abs(elevation) < RAISED ? around : `${around} and a little from ${height}`;
};

const amount = (count: number, unit: string): string => `${count} ${unit}${count === 1 ? '' : 's'}`;

const holdWords = ({ hold, sides }: StepWords): string[] => {
  if (hold === undefined) return [];
  const words = 'breaths' in hold ? amount(hold.breaths, 'breath') : amount(hold.seconds, 'second');
  return [sides.length > 1 ? `${words} each` : words];
};

const sideWords = (sides: readonly BodySide[]): string[] => {
  if (sides.length === 0) return [];
  return [sides.length === 1 ? `${sides.join()} side` : sides.join(' then ')];
};

const sentence = (parts: readonly string[]): string => {
  const text = parts.join(', ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

const stepWords = (name: string, view: string, step: StepWords): string => {
  const { number, label = name, sides, breath, note } = step;
  const facts = [...sideWords(sides), ...holdWords(step), ...(breath === undefined ? [] : [BREATH_WORDS[breath]])];
  const said = sentence([`step ${number}`, label, view, ...facts]);
  return note === undefined ? said : `${said} ${note}`;
};

/** Without a caption the figure stands alone, and its name is part of what it says. */
export const figureWords = (figure: FigureView, caption?: FigureCaption): string => {
  const { pose, side = pose.shows } = figure;
  const view = viewWords(seenPose(figure).camera);
  if (typeof caption === 'object') return stepWords(pose.name, view, caption);
  const seen = [view, ...sideWords(side === undefined ? [] : [side])];
  return sentence(caption === 'beside' ? seen : [pose.name, ...seen]);
};
