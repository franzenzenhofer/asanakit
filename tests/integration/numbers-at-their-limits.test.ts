/** A number that a pose can hold can be drawn and exported: every measure and place, as small and as large as the format allows. */
import { describe, expect, test } from 'vitest';
import { readFontFile, renderPng } from '@franzenzenhofer/asanakit';
import { jsonSchema, parsePose, type PoseSpec, renderSvg, solvePose } from '@franzenzenhofer/asanakit-engine';
import { svgToPdf } from '@franzenzenhofer/asanakit-pdf';
import { exportGlb } from '@franzenzenhofer/asanakit-three/node';

interface Node {
  readonly type?: string;
  readonly const?: string;
  readonly default?: unknown;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly prefixItems?: readonly Node[];
  readonly properties?: Readonly<Record<string, Node>>;
  readonly anyOf?: readonly Node[];
  readonly oneOf?: readonly Node[];
  readonly items?: Node;
}

const wholePose = (jsonSchema('pose') as Node).anyOf?.[0]?.properties ?? {};

/** Where the props and the annotations hold on. Every other field has a default. */
const PLACES: Readonly<Record<string, object>> = {
  block: { at: 'handTipL' }, strap: { from: 'handTipL', to: 'toeL' }, angle: { at: 'kneeL', from: 'hipJointL', to: 'ankleL' },
  line: { from: 'toeL', to: 'chest' }, arrow: { from: 'toeL', to: 'chest' }, label: { at: 'chest', text: 'Heart' }, plumb: { at: 'chest' }, point: { at: 'chest' },
};

/** What a number, or a pair of numbers, is at the end of its range. */
const endOf = (field: Node, end: 'minimum' | 'maximum'): unknown => {
  if (field.type === 'number') return field[end];
  const parts = field.prefixItems?.map((part) => part[end]) ?? [];
  return parts.length > 0 && parts.every((part) => part !== undefined) ? parts : undefined;
};

type Case = readonly [name: string, list: 'props' | 'annotations', thing: object];

const casesOf = (list: 'props' | 'annotations'): Case[] => (wholePose[list]?.items?.oneOf ?? []).flatMap(({ properties = {} }) => {
  const type = properties['type']?.const ?? '';
  const numbers = Object.entries(properties).filter(([, field]) => field.type === 'number' || field.prefixItems !== undefined);
  return numbers.flatMap(([key, field]) => (['minimum', 'maximum'] as const).map((end): Case =>
    [`${type}.${key} at its ${end}`, list, { type, ...PLACES[type], [key]: endOf(field, end) }]));
});

const CASES = [...casesOf('props'), ...casesOf('annotations')];

const poseWith = (list: string, thing: object): PoseSpec =>
  parsePose(JSON.stringify({ asanakit: 3, kind: 'pose', id: 'probe', name: 'Probe', [list]: [thing] }));

/** The smallest and largest coordinate of every list of points of a model. JSON has no word for one that is not finite: it says `null`. */
const boundsIn = (glb: Uint8Array): unknown[] => {
  const file = Buffer.from(glb);
  const { accessors } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { accessors: { type: string; min?: unknown[]; max?: unknown[] }[] };
  return accessors.filter(({ type }) => type === 'VEC3').flatMap(({ min = [], max = [] }) => [...min, ...max]);
};

test('every prop and every annotation with a number is among the cases', () => {
  expect(new Set(CASES.map(([name]) => name.split('.')[0]))).toEqual(
    new Set(['ground', 'mat', 'block', 'strap', 'wall', 'bolster', 'chair', 'blanket', 'angle', 'line', 'arrow', 'label']),
  );
});

describe.each(CASES)('%s', (_name, list, thing) => {
  test('can be drawn and exported', async () => {
    // Without a limit the field would be left out, and its default drawn.
    expect(Object.values(thing)).not.toContain(undefined);
    const pose = poseWith(list, thing);
    const svg = renderSvg(pose);
    expect(svg).not.toMatch(/NaN|Infinity/);
    expect(renderPng(svg, { width: 60 }).readUInt32BE(16)).toBe(60);
    // The words of an annotation cannot be in a PDF yet, whatever the numbers are.
    if (!svg.includes('dominant-baseline')) expect((await svgToPdf([svg], { title: 'Probe', readFont: readFontFile })).length).toBeGreaterThan(0);
    const bounds = boundsIn(await exportGlb(solvePose(pose), { props: pose.props }));
    expect(bounds.every((bound) => typeof bound === 'number' && Math.abs(bound) <= 128)).toBe(true);
  });
});

/** The path of every number of a schema that has no lower or no upper limit, wherever it stands in it. What follows an `if` only asks. */
const endlessIn = (node: unknown, path: string): string[] => {
  if (typeof node !== 'object' || node === null) return [];
  const { type, const: only, minimum, maximum } = node as Node;
  const isEndless = type === 'number' && only === undefined && (minimum === undefined || maximum === undefined);
  return [...(isEndless ? [path] : []), ...Object.entries(node).flatMap(([key, part]) => (key === 'if' ? [] : endlessIn(part, `${path}/${key}`)))];
};

test('no number of a pose is without limits but those of a claim, which are only compared', () => {
  expect(endlessIn(jsonSchema('pose'), '')).toEqual(['/$defs/expectation/properties/within', '/$defs/expectation/properties/atLeast']);
});
