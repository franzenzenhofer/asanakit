/** The options that every drawing command takes, and what the engine is told for them. */
import type { Command } from 'commander';
import { CAMERA_PRESET_IDS, DEFAULT_STYLE_ID, type RenderOptions, STYLE_IDS, STYLE_NAMES } from '@franzenzenhofer/asanakit-engine';
import { parseCamera, parseColor, parseIntOption, parseStyle } from './option-values.js';

/** The values as the command line gives them. */
export interface DrawingOptions {
  readonly out: string;
  readonly style: string;
  readonly leftColor?: string;
  readonly rightColor?: string;
  readonly width: string;
  readonly height: string;
  readonly camera?: string;
  readonly settle?: boolean;
  readonly title?: boolean;
  readonly caption?: boolean;
  readonly muscles?: boolean;
  readonly joints?: boolean;
  readonly gaze?: boolean;
  readonly breath?: boolean;
  readonly background?: string;
  readonly scale?: string;
  readonly lib?: string;
}

export const withDrawingOptions = (command: Command): Command =>
  command
    .option('-s, --style <style>', STYLE_IDS.map((id) => `${id} (${STYLE_NAMES[id]})`).join(' | '), DEFAULT_STYLE_ID)
    .option('-w, --width <px>', 'canvas width', '600')
    .option('-h, --height <px>', 'canvas height', '800')
    .option('--camera <view>', `${CAMERA_PRESET_IDS.join(' | ')}, or "azimuth=30,elevation=15"`)
    .option('--settle', 'drop the figure onto the ground with the physics engine before rendering')
    .option('--left-color <color>', 'stroke for LEFT-side bones (default: a dark gray, per style)')
    .option('--right-color <color>', 'stroke for right-side and centre bones')
    .option('--joints', 'draw a dot at every joint (off by default: they are scaffolding, not the drawing)')
    .option('--caption', 'draw the teaching cues below the figure')
    .option('--gaze', 'draw where the eyes look (the drishti of the pose) as a short dashed line from the head')
    .option('--breath', 'draw the breath of the pose as a small sign: triangle up inhale, down exhale, square hold, wave free')
    .option('--muscles', 'force the muscle layer on')
    .option('--no-muscles', 'force the muscle layer off')
    .option('--background <color>', 'background colour, or "none" for transparent')
    .option('--scale <px>', 'PNG output width in pixels (defaults to the canvas width)')
    .option('--lib <dir>', 'load poses from this directory instead of the bundled library');

/** Not among the options of every command: a contact sheet always prints the names. */
export const withTitleOption = (command: Command): Command =>
  command.option('--title', 'draw the pose name above the figure');

const styleOverrideFrom = ({ leftColor, rightColor, joints }: DrawingOptions): Pick<RenderOptions, 'styleOverride'> => {
  const figure = {
    ...(leftColor === undefined ? {} : { strokeLeft: parseColor(leftColor, 'left-color') }),
    ...(rightColor === undefined ? {} : { stroke: parseColor(rightColor, 'right-color') }),
    // Joint dots are scaffolding, not the drawing: off unless asked for.
    ...(joints === true ? { joints: 'dots' as const } : {}),
  };
  return Object.keys(figure).length === 0 ? {} : { styleOverride: { figure } };
};

/** How a figure is drawn, in a picture of its own and in the cell of a contact sheet. */
export const figureOptionsFrom = (options: DrawingOptions): Omit<RenderOptions, 'width' | 'height' | 'title'> => ({
  style: parseStyle(options.style),
  ...styleOverrideFrom(options),
  caption: options.caption === true,
  gaze: options.gaze === true,
  breath: options.breath === true,
  ...(options.camera === undefined ? {} : { camera: parseCamera(options.camera) }),
  ...(options.muscles === undefined ? {} : { muscles: options.muscles }),
  ...(options.background === undefined ? {} : { background: parseColor(options.background, 'background') }),
});

export const renderOptionsFrom = (options: DrawingOptions): RenderOptions => ({
  ...figureOptionsFrom(options),
  width: parseIntOption(options.width, 'width'),
  height: parseIntOption(options.height, 'height'),
  title: options.title === true,
});
