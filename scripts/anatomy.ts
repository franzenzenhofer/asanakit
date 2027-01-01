/**
 * How far each of our muscles is from an anatomical model, as a table.
 *
 *   npm run anatomy                       against the numbers in scripts/anatomy/model.json
 *   npm run anatomy -- <measured file>    against other numbers of scripts/anatomy/model/measure_model.py
 *
 * The second table has the two edges of each muscle in every tenth of its way. Each cell of the first one says ours / model (difference). How the model is measured: scripts/anatomy/README.md.
 */
import { compareAll, type Comparison } from './anatomy/compare.js';
import { edgesOff, type Edges, type Level } from './anatomy/levels.js';
import { readModel } from './anatomy/model.js';

const PARTS: Readonly<Record<string, string>> = { torso: 'trunk', thighL: 'thigh', shinL: 'shin', upperArmL: 'upper arm', forearmL: 'forearm' };

const signed = (number: number, digits = 0): string => `${number < 0 ? '-' : '+'}${Math.abs(number).toFixed(digits)}`;

const percent = (share: number | undefined): string => (share === undefined ? 'not in the file' : `${(share * 100).toFixed(0)}%`);

const rowOf = ({ id, part, isDeep, ours, model, error, overlap }: Comparison): string => `| ${[
  `${id}, ${PARTS[part]}${isDeep ? ' (any depth)' : ''}`,
  `${ours.begins.toFixed(2)} / ${model.begins.toFixed(2)} (${signed(error.begins, 2)})`,
  `${ours.ends.toFixed(2)} / ${model.ends.toFixed(2)} (${signed(error.ends, 2)})`,
  `${ours.width.toFixed(2)} / ${model.width.toFixed(2)} (${signed(error.width * 100)}%)`,
  `${ours.degrees.toFixed(0)} / ${model.degrees.toFixed(0)}`,
  `${ours.middle.toFixed(0)} / ${model.middle.toFixed(0)} (${signed(error.middle)})`,
  percent(overlap?.onIt),
  percent(overlap?.covers),
].join(' | ')} |`;

const turned = (edges: Edges | null): string => (edges === null ? 'nothing' : edges.join(' to '));

const levelRow = ({ id, part }: Comparison) => (level: Level): string =>
  `| ${[`${id}, ${PARTS[part]}`, level.at.toFixed(2), turned(level.ours), turned(level.model), edgesOff(level)?.map((edge) => signed(edge)).join(' and ') ?? ''].join(' | ')} |`;

const LEVELS_HEAD = ['Muscle, on', 'At', 'Ours from edge to edge', 'The model', 'Off by, in degrees'];

const tableOf = (head: readonly string[], rows: readonly string[]): string[] => [`| ${head.join(' | ')} |`, `|${'---|'.repeat(head.length)}`, ...rows, ''];

const HEAD = ['Muscle, on', 'Begins', 'Ends', 'Width in bone lengths', 'Width in degrees', 'Middle in degrees', 'Ours on the right muscle', 'Its area we cover'];

const model = readModel(process.argv[2]);
const all = compareAll(model);
console.log([...tableOf(HEAD, all.map(rowOf)), ...tableOf(LEVELS_HEAD, all.flatMap((each) => (each.levels ?? []).map(levelRow(each)))), model.credit].join('\n'));
