import { readFile } from 'node:fs/promises';
import type { Command } from 'commander';
import {
  BONE_IDS,
  CAMERA_PRESET_IDS,
  jsonSchema,
  LANDMARK_IDS,
  MUSCLE_IDS,
  MUSCLES,
  parseDocument,
  STYLE_IDS,
  STYLES,
  validatePose,
} from '@franzenzenhofer/asanakit-engine';
import { library, resolvePose } from '../resolve.js';

const json = (value: unknown): void => {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
};

export const registerInfoCommands = (program: Command): void => {
  program
    .command('list')
    .description('List the poses and sequences in the library')
    .option('--json', 'machine-readable output')
    .option('--lib <dir>', 'load poses from this directory')
    .action(async (options: { json?: boolean; lib?: string }) => {
      const lib = await library(options.lib);
      const poses = [...lib.poses.values()];

      if (options.json === true) {
        json({
          poses: poses.map((p) => ({
            id: p.id,
            name: p.name,
            sanskrit: p.sanskrit,
            family: p.family,
            difficulty: p.difficulty,
            tags: p.tags,
          })),
          sequences: [...lib.sequences.values()].map((s) => ({
            id: s.id,
            name: s.name,
            steps: s.sections.reduce((n, sec) => n + sec.steps.length, 0),
          })),
        });
        return;
      }

      for (const p of poses) {
        const sanskrit = p.sanskrit === undefined ? '' : `  ${p.sanskrit}`;
        process.stdout.write(`${p.id.padEnd(30)} ${p.name}${sanskrit}\n`);
      }
      for (const s of lib.sequences.values()) {
        const steps = s.sections.reduce((n, sec) => n + sec.steps.length, 0);
        process.stdout.write(`\nsequence: ${s.id} - ${s.name} (${steps} steps)\n`);
      }
    });

  program
    .command('validate <files...>')
    .description('Check files of poses, sheets and sequences against the format; exits non-zero at the first wrong file')
    .action(async (files: string[]) => {
      for (const file of files) {
        const { kind, id } = parseDocument(await readFile(file, 'utf8'), file);
        process.stdout.write(`ok  ${file}  (${kind} ${id})\n`);
      }
    });

  program
    .command('lint [poses...]')
    .description('Check poses against the limits of a real body; defaults to the whole library')
    .option('--lib <dir>', 'load poses from this directory')
    .action(async (refs: string[], options: { lib?: string }) => {
      const lib = await library(options.lib);
      const targets = refs.length === 0 ? [...lib.poses.values()] : await Promise.all(refs.map((r) => resolvePose(r, options.lib)));

      // A warning is a warning: it is said out loud, and it does not fail the gate.
      // Only an impossible body does that.
      let failed = 0;
      let warned = 0;
      for (const pose of targets) {
        const issues = validatePose(pose);
        if (issues.length === 0) {
          process.stdout.write(`ok    ${pose.id}\n`);
          continue;
        }
        const errors = issues.filter((i) => i.severity === 'error');
        if (errors.length > 0) failed += 1;
        else warned += 1;

        for (const issue of issues) {
          process.stdout.write(`${issue.severity === 'error' ? 'FAIL' : 'warn'}  ${pose.id}: ${issue.message}\n`);
        }
      }

      process.stdout.write(`\n${targets.length - failed}/${targets.length} poses sound`);
      process.stdout.write(warned > 0 ? ` (${warned} with warnings)\n` : '\n');
      if (failed > 0) process.exitCode = 1;
    });

  program
    .command('schema [what]')
    .description('Print the JSON Schema for the pose or sequence format')
    .action((what: string = 'pose') => {
      if (what !== 'pose' && what !== 'sequence') throw new Error('schema takes "pose" or "sequence"');
      json(jsonSchema(what));
    });

  program
    .command('vocab')
    .description('Print every joint, landmark, muscle and style name the format accepts')
    .action(() => {
      json({
        joints: BONE_IDS,
        jointAxes: ['flex', 'extend', 'abduct', 'adduct', 'twist', 'externalRotation', 'internalRotation'],
        landmarks: LANDMARK_IDS,
        muscles: MUSCLE_IDS.map((id) => ({ id, label: MUSCLES[id].label, region: MUSCLES[id].region })),
        styles: STYLE_IDS.map((id) => ({ id, label: STYLES[id].label })),
        cameras: CAMERA_PRESET_IDS,
      });
    });
};
