/** What a list shows of an asana, a sheet or a collection of the teacher, and what a search finds it by. */
import {
  applyVariation, completePose, isVariation, parseAuthoredPose, searchPoses, type AnyPose, type PoseSpec, type SearchablePose, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import type { CollectionItem } from './collection-edits.js';
import { baseIdOf, checkedDocument } from './documents.js';
import type { Source } from './work.js';

export interface ListedWork<Listed> extends SearchablePose {
  readonly object: Listed;
  /** The name of what it was made from. */
  readonly from?: string;
  /** The id of that. */
  readonly fromId?: string;
  /** Of a variation: the id of the asana it says only the difference from. */
  readonly baseId?: string | undefined;
  /** An asana, whole. A sheet and a collection have none: their cover has to be found. */
  readonly pose?: PoseSpec;
  /** How many steps a sheet has. */
  readonly steps?: number;
  /** What a collection holds. */
  readonly items?: readonly CollectionItem[];
}

/** Nobody types the random letters at the end of an id, and three of them are easily part of a word. */
const NO_ID = '';

const fromOf = (parent: { readonly id: string; readonly name: string } | undefined): { readonly from?: string; readonly fromId?: string } =>
  (parent === undefined ? {} : { from: parent.name, fromId: parent.id });

const missingBase = ({ id, extends: { id: base } }: VariationSpec): never => {
  throw new Error(`the variation "${id}" needs the text of its base "${base}"`);
};

const listAsana = <Listed extends Source>(object: Listed, written: AnyPose): ListedWork<Listed> => {
  const base = object.base === undefined ? undefined : parseAuthoredPose(object.base);
  const pose = isVariation(written) ? completePose(applyVariation(base ?? missingBase(written), written)) : written;
  const { name, sanskrit, translation, aliases, family, tags, derivedFrom } = pose;
  return { object, id: NO_ID, name, sanskrit, translation, aliases, family, tags, pose, baseId: baseIdOf(written), ...fromOf(derivedFrom[0] ?? base) };
};

/** For an object that the store could read. */
export const listWork = <Listed extends Source>(object: Listed): ListedWork<Listed> => {
  const document = checkedDocument(object.text);
  if (document.kind === 'pose') return listAsana(object, document);
  const { name, derivedFrom } = document;
  const held = document.kind === 'collection' ? { items: document.items } : { steps: document.sections.reduce((sum, { steps }) => sum + steps.length, 0) };
  return { object, id: NO_ID, name, aliases: [], tags: [], ...held, ...fromOf(derivedFrom[0]) };
};

/** By the rules of the engine, for sheets too: accents and the usual spellings do not count. An empty query finds everything. */
export const findWork = <Listed>(query: string, works: readonly ListedWork<Listed>[]): readonly ListedWork<Listed>[] => searchPoses(query, works);
