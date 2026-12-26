/**
 * Reads docs/AUTHORING.md as the exercise it is. A block of YAML that begins with the comment `# name.pose.yaml` starts
 * that file, every later one changes it, and a command or a picture shows the file as it is at that place.
 *
 * The pictures of the guide are drawn from it, and tests/guide.test.ts does everything it tells a reader to do.
 */
import { readFileSync } from 'node:fs';
import {
  applyVariation, isVariation, parseDocument, parsePose, type PoseSpec, type PoseSpecInput, serializePose, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import { AUTHORING } from './write-docs.js';

export interface GuidePart {
  readonly kind: 'yaml' | 'bash' | 'console' | 'picture';
  /** What is inside the fence, or the path of the picture. */
  readonly text: string;
}

/** The files a reader has written so far, by name, the one in work last. */
export type Files = ReadonlyMap<string, PoseSpecInput | VariationSpec>;

export interface Place {
  readonly part: GuidePart;
  readonly files: Files;
}

const PART = /^```(yaml|bash|console)\n([^]*?)^```$|^!\[[^\]]+\]\(([^)\s]+)\)$/gm;

export const partsOf = (document: string): GuidePart[] =>
  [...document.matchAll(PART)].map(([, kind, text, picture]) =>
    (picture === undefined ? { kind: kind as GuidePart['kind'], text: text ?? '' } : { kind: 'picture', text: picture }));

const FILE_NAME = /^# (\S+\.pose\.yaml)\n/;

/** A block without a file name says what changes, exactly as a variation of the file would. */
const changed = (pose: PoseSpecInput, name: string, text: string): PoseSpecInput => {
  const head = `asanakit: 3\nkind: pose\nid: change\nname: ${pose.name}\nextends: { id: ${pose.id} }\n`;
  const change = parseDocument(head + text, name, ['pose']);
  if (!isVariation(change)) throw new Error(`${name}: a change must be read as a variation`);
  return { ...applyVariation(pose, change), id: pose.id };
};

const afterYaml = (files: Files, text: string): Files => {
  const name = FILE_NAME.exec(text)?.[1];
  if (name !== undefined) {
    const others = [...files].filter(([other]) => other !== name);
    return new Map([...others, [name, parseDocument(text, name, ['pose'])]]);
  }
  const last = [...files].at(-1);
  // Before the first file a block only shows how something is written.
  if (last === undefined) return files;
  const [file, pose] = last;
  if (isVariation(pose)) return files;
  return new Map([...files, [file, changed(pose, file, text)]]);
};

/** Every part of the guide with the files as a reader has them there, a block of YAML with what it makes of them. */
export const placesOf = (document: string): Place[] => {
  let files: Files = new Map();
  return partsOf(document).map((part) => {
    if (part.kind === 'yaml') files = afterYaml(files, part.text);
    return { part, files };
  });
};

/** The figure of the file in work; a variation finds its base among the other files. */
export const poseInWork = (files: Files): PoseSpec => {
  const pose = [...files.values()].at(-1);
  if (pose === undefined) throw new Error('the guide shows a figure before it has a file');
  if (!isVariation(pose)) return parsePose(serializePose(pose));
  const base = [...files.values()].find(({ id }) => id === pose.extends.id);
  if (base === undefined || isVariation(base)) throw new Error(`the guide has no whole pose "${pose.extends.id}"`);
  return parsePose(serializePose(applyVariation(base, pose)));
};

export const guide = (): string => readFileSync(AUTHORING, 'utf8');
