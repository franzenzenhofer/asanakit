import type { Command } from 'commander';
import { PAPER_IDS } from '@franzenzenhofer/asanakit-engine';
import {
  type ContactSheetOptions, drawContactSheet, drawPose, drawSequence, drawSheetFile, type SequenceOptions, type SheetFileOptions,
} from '../draw.js';
import { type DrawingOptions, withDrawingOptions, withTitleOption } from '../drawing-options.js';
import { givenOptions } from '../given-options.js';
import { planRender, planSequence, planSheet } from '../output-plan.js';

const registerRender = (program: Command): void => {
  const command = program
    .command('render <pose>')
    .description('Render one pose (a .pose.yaml file, or a library id) to SVG or PNG')
    .requiredOption('-o, --out <file>', 'output path; the extension picks the format (.svg, .png, or .html showcase with embedded 3D viewer)');
  withTitleOption(withDrawingOptions(command)).action((ref: string, options: DrawingOptions) =>
    drawPose(ref, options, planRender(options.out, givenOptions(command))));
};

const registerSheet = (program: Command): void => {
  const command = program
    .command('sheet [poses...]')
    .description('Render many poses into one contact sheet, or a .sheet.yaml document to paper pages')
    .requiredOption('-o, --out <file>', 'output path (.svg or .png; with --spec also .html, ready to print)')
    .option('-c, --columns <n>', 'columns in the grid', '6')
    .option('--sequence <id>', 'lay out a whole sequence in practice order')
    .option('--all', 'every pose in the library')
    .option('--sheet-title <text>', 'title printed across the top')
    .option('--numbered', 'number each cell')
    .option('--spec <file>', 'render a .sheet.yaml document to paginated paper pages instead of a contact sheet; the file says how they look')
    .option('--paper <size>', `with --spec: override the sheet paper: ${PAPER_IDS.join(' | ')}`);
  withDrawingOptions(command).action((refs: string[], options: ContactSheetOptions & SheetFileOptions & { spec?: string }) => {
    const plan = planSheet(options.out, refs, givenOptions(command));
    return options.spec === undefined ? drawContactSheet(refs, options, plan) : drawSheetFile(options.spec, options, plan);
  });
};

const registerSequence = (program: Command): void => {
  const command = program
    .command('sequence <id>')
    .description('Render every pose of a sequence into a directory, numbered in practice order')
    .requiredOption('-o, --out <dir>', 'output directory')
    .option('--format <ext>', 'svg or png', 'svg');
  withTitleOption(withDrawingOptions(command)).action((id: string, options: SequenceOptions) =>
    drawSequence(id, options, planSequence(options.format, givenOptions(command))));
};

export const registerRenderCommands = (program: Command): void => {
  registerRender(program);
  registerSheet(program);
  registerSequence(program);
};
