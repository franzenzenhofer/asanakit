/** What a list shows of an asana or a sheet of the teacher, and what a search finds it by. */
import {
  applyVariation, completePose, isVariation, parseAuthoredPose, searchPoses, type AnyPose, type PoseSpec, type SearchablePose, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';
import { checkedDocument } from './documents.js';
import type { Source } from './work.js';

export interface ListedWork<Listed> extends SearchablePose {
  readonly object: Listed;
  /** The name of what it was made from. */
  readonly from?: string;
  /** An asana, whole. A sheet has none: its cover is found by `sheetCover`. */
  readonly pose?: PoseSpec;
}

/** Nobody types the random letters at the end of an id, and three of them are easily part of a word. */
const NO_ID = '';

const fromOf = (from: string | undefined): { readonly from?: string } => (from === undefined ? {} : { from });

const missingBase = ({ id, extends: { id: base } }: VariationSpec): never => {
  throw new Error(`the variation "${id}" needs the text of its base "${base}"`);
};

const listAsana = <Listed extends Source>(object: Listed, written: AnyPose): ListedWork<Listed> => {
  const base = object.base === undefined ? undefined : parseAuthoredPose(object.base);
  const pose = isVariation(written) ? completePose(applyVariation(base ?? missingBase(written), written)) : written;
  const { name, sanskrit, translation, aliases, tags, derivedFrom } = pose;
  return { object, id: NO_ID, name, sanskrit, translation, aliases, tags, pose, ...fromOf(derivedFrom[0]?.name ?? base?.name) };
};

/** For an object that the store could read. */
export const listWork = <Listed extends Source>(object: Listed): ListedWork<Listed> => {
  const document = checkedDocument(object.text);
  if (document.kind === 'pose') return listAsana(object, document);
  const { name, derivedFrom } = document;
  return { object, id: NO_ID, name, aliases: [], tags: [], ...fromOf(derivedFrom[0]?.name) };
};

/** By the rules of the engine, for sheets too: accents and the usual spellings do not count. An empty query finds everything. */
export const findWork = <Listed>(query: string, works: readonly ListedWork<Listed>[]): readonly ListedWork<Listed>[] => searchPoses(query, works);
