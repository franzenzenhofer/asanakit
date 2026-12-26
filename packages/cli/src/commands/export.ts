import type { Command } from 'commander';
import { DEFAULT_STYLE_ID, KEYPOINT_FORMATS, STYLE_IDS, STYLES } from '@franzenzenhofer/asanakit-engine';
import { exportGlb, exportGltf } from '@franzenzenhofer/asanakit-three/node';
import { keypointsOf, landmarksOf } from '../figure-data.js';
import { parseKeypointFormat, parseStyle } from '../option-values.js';
import { formatOfFile } from '../output-plan.js';
import { landmarksText } from '../reports.js';
import { resolvePose } from '../resolve.js';
import { type SettleOption, skeletonFor } from '../solve.js';
import { printJson, writeOutput } from '../write.js';

interface PoseOptions extends SettleOption {
  readonly lib?: string;
}

const withPoseOptions = (command: Command): Command =>
  command
    .option('--settle', 'drop the figure onto the ground with the physics engine first')
    .option('--lib <dir>', 'load poses from this directory');

const MODELS = { glb: exportGlb, gltf: exportGltf } as const;

const registerGltf = (program: Command): void => {
  const command = program
    .command('gltf <pose>')
    .description('Export a pose as a 3D model any glTF viewer can orbit and zoom (.glb or .gltf)')
    .requiredOption('-o, --out <file>', 'output path; the extension picks binary .glb or JSON .gltf')
    .option('-s, --style <style>', STYLE_IDS.join(' | '), DEFAULT_STYLE_ID);
  withPoseOptions(command).action(async (ref: string, options: PoseOptions & { readonly out: string; readonly style: string }) => {
    const exportModel = MODELS[formatOfFile(options.out, ['glb', 'gltf'])];
    const style = STYLES[parseStyle(options.style)];
    const pose = await resolvePose(ref, options.lib);
    const { engaged, stretched } = pose.muscles;
    const skeleton = await skeletonFor(pose, options);
    await writeOutput(options.out, await exportModel(skeleton, { style, engaged, stretched, props: pose.props }));
  });
};

const registerKeypoints = (program: Command): void => {
  const command = program
    .command('keypoints <pose>')
    .description('Export a pose as pose-estimation keypoints (MediaPipe 33 or COCO 17)')
    .option('-f, --format <name>', KEYPOINT_FORMATS.join(' | '), KEYPOINT_FORMATS[0])
    .option('--normalize', 'emit 0..1 image coordinates with y pointing down');
  withPoseOptions(command).action(async (ref: string, options: PoseOptions & { readonly format: string; readonly normalize?: boolean }) => {
    const format = parseKeypointFormat(options.format);
    const pose = await resolvePose(ref, options.lib);
    printJson(keypointsOf(pose, await skeletonFor(pose, options), { format, normalize: options.normalize === true }));
  });
};

const registerLandmarks = (program: Command): void => {
  const command = program
    .command('landmarks <pose>')
    .description('Print where every named point of the body is')
    .option('--json', "machine-readable output, with every bone's endpoints, orientation and length");
  withPoseOptions(command).action(async (ref: string, { json, ...options }: PoseOptions & { readonly json?: boolean }) => {
    const pose = await resolvePose(ref, options.lib);
    const skeleton = await skeletonFor(pose, options);
    if (json === true) printJson(landmarksOf(pose, skeleton));
    else process.stdout.write(landmarksText(skeleton));
  });
};

export const registerExportCommands = (program: Command): void => {
  registerGltf(program);
  registerKeypoints(program);
  registerLandmarks(program);
};
