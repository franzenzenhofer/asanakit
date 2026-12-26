import type { Command } from 'commander';
import { PAPER_IDS } from '@franzenzenhofer/asanakit-engine';
import {
  type ContactSheetOptions, drawContactSheet, drawPose, drawSheetFile, drawStrip, type SheetFileOptions, type StripOptions,
} from '../draw.js';
import { type DrawingOptions, withDrawingOptions, withTitleOption } from '../drawing-options.js';
import { givenOptions, givenValues } from '../given-options.js';
import { planRender, planSheet, planStrip } from '../output-plan.js';

const registerRender = (program: Command): void => {
  const command = program
    .command('render <pose>')
    .description('Render one pose (a .pose.yaml file, or a library id) to SVG, PNG or PDF')
    .requiredOption('-o, --out <file>', 'output path; the extension picks the format (.svg, .png, .pdf, or .html showcase with embedded 3D viewer)');
  withTitleOption(withDrawingOptions(command)).action((ref: string, options: DrawingOptions) =>
    drawPose(ref, options, planRender(options.out, givenOptions(command))));
};

const registerSheet = (program: Command): void => {
  const command = program
    .command('sheet [poses...]')
    .description('Render many poses into one contact sheet, or a .sheet.yaml document to paper pages')
    .requiredOption('-o, --out <file>', 'output path (.svg, .png or .pdf; with --spec also .html, ready to print)')
    .option('-c, --columns <n>', 'figures in a row; with --spec the default is what the file says', '6')
    .option('--sheet <id>', 'the steps of a sheet of the library, in practice order')
    .option('--all', 'every pose in the library')
    .option('--sheet-title <text>', 'title printed across the top')
    .option('--numbered', 'number each cell')
    .option('--spec <file>', 'render a .sheet.yaml document to paginated paper pages instead of a contact sheet; --paper, --style, --columns and --pages take the place of what the file says')
    .option('--paper <size>', `with --spec: override the sheet paper: ${PAPER_IDS.join(' | ')}`)
    .option('--pages <n>', 'with --spec: fill at most so many pages, with as many figures in a row as that takes');
  withDrawingOptions(command).action((refs: string[], options: ContactSheetOptions & SheetFileOptions & { spec?: string }) => {
    const plan = planSheet(options.out, refs, givenOptions(command));
    return options.spec === undefined ? drawContactSheet(refs, options, plan) : drawSheetFile(options.spec, { ...givenValues(command, options), out: options.out }, plan);
  });
};

const registerStrip = (program: Command): void => {
  const command = program
    .command('strip <from> <to>')
    .description('Render the way from one pose to another as frames in a row, on one ground line and in one size')
    .requiredOption('-o, --out <file>', 'output path (.svg or .png)')
    .option('-n, --frames <n>', 'how many frames, the two poses included', '5');
  withDrawingOptions(command).action((from: string, to: string, options: StripOptions) =>
    drawStrip([from, to], options, planStrip(options.out, givenOptions(command))));
};

export const registerRenderCommands = (program: Command): void => {
  registerRender(program);
  registerSheet(program);
  registerStrip(program);
};
