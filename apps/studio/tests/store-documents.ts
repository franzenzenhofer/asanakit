import { files } from '@franzenzenhofer/asanakit-library';
import {
  contentHash, isVariation, parseAnyPose, parseAuthoredSheet, parsePose, serializePose, serializeSheet, type PoseSpec,
} from '@franzenzenhofer/asanakit-engine';
import type { Draft } from '../src/store/change.js';
import { StoreError, type StoreFault } from '../src/store/faults.js';

/** Texts of documents as a teacher may have them, and what a refused change says. For the tests of the store, in Node and in a browser. */

export const poseText = (id: string, name: string, knee = 10): string =>
  `# my own words\nasanakit: 3\nkind: pose\nid: ${id}\nname: ${name}\nfigure:\n  joints:\n    shinL: ${knee}\n`;

/** A variation that is a little easier than its base and says nothing else. */
export const variationText = (id: string, name: string, { base, hash }: { readonly base: string; readonly hash?: string }): string =>
  `asanakit: 3\nkind: pose\nid: ${id}\nname: ${name}\nextends:\n  id: ${base}\n${hash === undefined ? '' : `  hash: ${hash}\n`}difficulty: 1\n`;

/** A sheet with the steps `tree` and `warrior`, and with the asanas it carries. */
export const sheetText = (id: string, name: string, carried: readonly string[]): string =>
  `asanakit: 3\nkind: sheet\nid: ${id}\nname: ${name}\nsections:\n  - name: Practice\n    steps:\n      - pose: tree\n      - pose: warrior\n`
  + `poses: [${carried.map((pose) => `{ id: ${pose}, name: ${pose} }`).join(', ')}]\n`;

/** A sheet that has its asanas in all three ways: `tadasana` of the library as a pin, `palm` whole, and `tree-low` as a variation of `tree`. */
export const mixedSheetText = ({ pin, base }: { readonly pin?: string; readonly base?: string }): string =>
  `asanakit: 3\nkind: sheet\nid: mixed\nname: Mixed\nsections:\n  - name: Practice\n    steps:\n      - pose: tadasana\n      - pose: palm\n      - pose: tree-low\n`
  + `poses:\n  - { id: tadasana${pin === undefined ? '' : `, hash: ${pin}`} }\n  - { id: palm, name: Palm }\n`
  + `  - { id: tree-low, name: Low tree, extends: { id: tree${base === undefined ? '' : `, hash: ${base}`} }, difficulty: 1 }\n`;

/** What a sheet says about its print, without the defaults. */
export const writtenPrint = (text: string): unknown => parseAuthoredSheet(text).print;

/** The file of a bundled asana. */
export const bundledText = (id: string): string => {
  const file = files.find(({ path }) => path.endsWith(`/${id}.pose.yaml`));
  if (file === undefined) throw new Error(`the library has no asana "${id}"`);
  return file.text;
};

/** How many asanas the library has. */
export const ASANAS = files.filter(({ path }) => path.endsWith('.pose.yaml')).length;

/** What a file says itself: of a variation only the difference from its base. */
export const storedPose = (text: string): ReturnType<typeof parseAnyPose> => parseAnyPose(text);

/** The asana that a file says, with all defaults. */
export const poseOf = (text: string): PoseSpec => parsePose(text);

/** The hash of an asana that is written out, and is no variation. */
export const asanaHash = (text: string): Promise<string> => contentHash(parsePose(text));

export const libraryHash = (id: string): Promise<string> => asanaHash(bundledText(id));

/** 150 asanas and 50 sheets with 12 asanas each, made from the bundled poses that are written whole: more than a teacher collects in years. */
export const manyTexts = (): string[] => {
  const poses = files.filter(({ path }) => path.endsWith('.pose.yaml')).map(({ text }) => parseAnyPose(text)).filter((pose) => !isVariation(pose));
  const some = (from: number, count: number) => Array.from({ length: count }, (_, n) => poses.slice((from + n) % poses.length)).flatMap(([pose]) => pose ?? []);
  const asanas = some(0, 150).map((pose, n) => serializePose({ ...pose, id: `${pose.id}-own${n}`, name: `${pose.name} ${n}` }));
  const sheets = Array.from({ length: 50 }, (_, n) => {
    const carried = some(n * 7, 12);
    const steps = carried.map(({ id }) => ({ pose: id }));
    return serializeSheet({ asanakit: 3, kind: 'sheet', id: `sheet-${n}`, name: `Sheet ${n}`, sections: [{ name: 'Practice', steps }], poses: carried });
  });
  return [...asanas, ...sheets];
};

export const mine = (text: string): Draft => ({ text, origin: 'made-here' });

export const faultOf = async (work: Promise<unknown>): Promise<StoreFault> => {
  const error = await work.then(() => undefined, (reason: unknown) => reason);
  if (error instanceof StoreError) return error.fault;
  throw new Error('no StoreError', { cause: error });
};
