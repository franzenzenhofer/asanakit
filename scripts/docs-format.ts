/** The blocks about what a file may say: its words, the fields of its maps and the relations of `expect`. */
import {
  BODY_SIDES, BREATHS, DEFAULT_STYLE_ID, DOCUMENT_KINDS, DRISHTI_IDS, DRISHTIS, jsonSchema, JOINT_AXES,
  ORIENTATIONS, PAPER_IDS, PAPERS, RECOMMENDED_FAMILIES, RECOMMENDED_TAGS, RELATION_IDS, RELATION_LIMITS, STEP_SIDES, STYLE_IDS,
  STYLE_NAMES, type RelationId,
} from '@franzenzenhofer/asanakit-engine';
import { definition, fieldTable, type Node, poseProperty, property, takes } from './docs-schema.js';
import { code, codes, table } from './docs-markdown.js';

const limitOf = (id: RelationId): string[] => {
  const limit = RELATION_LIMITS[id];
  if (limit === undefined) return ['', '', ''];
  const unit = limit.unit === 'degree' ? 'degrees' : 'body heights';
  return [code(limit.key), limit.usual === undefined ? 'must be given' : String(limit.usual), unit];
};

export const relations = (): string => {
  const entry = definition('expectation');
  const rows = RELATION_IDS.map((id) => {
    const node = property(entry, id);
    return [code(id), takes(node), ...limitOf(id), node.description ?? ''];
  });
  return table(['Relation', 'Takes', 'Limit', 'Usual limit', 'Counted in', 'Meaning'], rows);
};

export const aimFields = (): string => fieldTable(definition('aimDirection'));

export const rootFields = (): string => fieldTable(property(poseProperty('figure'), 'root'));

/** A camera is a preset name or a map of angles; this is the map. */
export const cameraFields = (): string => {
  const angles = poseProperty('camera').anyOf?.find((choice) => choice.type === 'object');
  if (angles === undefined) throw new Error('the JSON Schema has no map of camera angles');
  return fieldTable(angles);
};

const sheetPrint = (): Node => property(jsonSchema('sheet'), 'print');

export const printSettings = (): string => fieldTable(sheetPrint());

/** The switches as a file writes them, each with its default. */
export const printSwitches = (): string => {
  const switches = Object.entries(property(sheetPrint(), 'show').properties ?? {});
  const lines = switches.map(([name, node]) => ({ written: `    ${name}: ${String(node.default)}`, meaning: node.description ?? '' }));
  const width = Math.max(...lines.map(({ written }) => written.length));
  const body = lines.map(({ written, meaning }) => `${written.padEnd(width)}   # ${meaning}`);
  return ['```yaml', 'print:', '  show:', ...body, '```'].join('\n');
};

export const styles = (): string =>
  table(
    ['Style', 'Name', 'Default'],
    STYLE_IDS.map((id) => [code(id), STYLE_NAMES[id], id === DEFAULT_STYLE_ID ? 'yes' : '']),
  );

export const drishtis = (): string => table(['`drishti`', 'The eyes look'], DRISHTI_IDS.map((id) => [code(id), DRISHTIS[id]]));

export const tags = (): string => table(['Tag', 'The figure'], Object.entries(RECOMMENDED_TAGS).map(([tag, says]) => [code(tag), says]));

export const papers = (): string =>
  table(
    ['`paper`', 'Width in mm', 'Height in mm'],
    PAPER_IDS.map((id) => [code(id), String(PAPERS[id].widthMm), String(PAPERS[id].heightMm)]),
  );

export const words = (): string =>
  table(['Where', 'Words'], [
    ['`kind` of a document', codes(DOCUMENT_KINDS)],
    ['an entry of `joints`', codes(JOINT_AXES)],
    ['`breath`', codes(BREATHS)],
    ['`shows` of a pose, `startSide` of a sheet', codes(BODY_SIDES)],
    ['`side` of a step', codes(STEP_SIDES)],
    ['`orientation` of the paper', codes(ORIENTATIONS)],
    ['`status` of a `review`', codes(property(definition('review'), 'status').enum ?? [])],
    ['`family` of a pose, recommended; any text is allowed', codes(RECOMMENDED_FAMILIES)],
  ]);
