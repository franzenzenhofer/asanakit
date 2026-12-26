import type { Command } from 'commander';
import { CAMERA_PRESET_IDS, DEFAULT_STYLE_ID, STYLE_IDS } from '@franzenzenhofer/asanakit-engine';
import { givenOptions } from '../given-options.js';
import { planShowcase, planViewer } from '../output-plan.js';
import { type HtmlOptions, type ViewOptions, writeShowcase, writeViewer } from '../pages.js';

const registerView = (program: Command): void => {
  program
    .command('view <pose>')
    .description('Write a self-contained interactive 3D viewer (orbit, zoom, pan) as one offline HTML file')
    .option('-o, --out <file>', 'output path, .html (defaults to <pose-id>.viewer.html)')
    .option('-s, --style <style>', STYLE_IDS.join(' | '), DEFAULT_STYLE_ID)
    .option('--camera <view>', `starting viewpoint: ${CAMERA_PRESET_IDS.join(' | ')}, or "azimuth=30,elevation=15"`)
    .option('--settle', 'drop the figure onto the ground with the physics engine first')
    .option('--open', 'open the viewer in the default browser')
    .option('--lib <dir>', 'load poses from this directory')
    .action((ref: string, options: ViewOptions) => {
      planViewer(options.out);
      return writeViewer(ref, options);
    });
};

const registerHtml = (program: Command): void => {
  const command = program
    .command('html [poses...]')
    .description('Write ONE self-contained HTML: interactive 3D viewer with pose picker plus an SVG gallery')
    .requiredOption('-o, --out <file>', 'output path (.html)')
    .option('-s, --style <style>', STYLE_IDS.join(' | '), DEFAULT_STYLE_ID)
    .option('--all', 'every pose in the library')
    .option('--sheet <id>', 'every distinct pose of a sheet of the library, in practice order')
    .option('--title <text>', 'page title')
    .option('--settle', 'drop each figure onto the ground with the physics engine first')
    .option('--open', 'open the page in the default browser')
    .option('--lib <dir>', 'load poses from this directory');
  command.action((refs: string[], options: HtmlOptions) => {
    planShowcase(options.out, refs, givenOptions(command));
    return writeShowcase(refs, options);
  });
};

export const registerViewCommands = (program: Command): void => {
  registerView(program);
  registerHtml(program);
};
