/** The two drawings side by side, and what the yes to the newer one makes of the asana or the sheet. */
import {
  completePose, completeSheet, contentHash, jointName, serializePose, setPins, validatePose, type AnyPose, type ContentHash, type Issue, type StyleId,
} from '@franzenzenhofer/asanakit-engine';
import { differencesBetween } from './differences.js';
import { checkedDocument } from './documents.js';
import type { NewerDrawing } from './newer.js';
import { picturedAsana } from './origin.js';
import type { Versions } from './versions.js';
import { readWork, writeWork, type Source } from './work.js';

type Pictured = Awaited<ReturnType<typeof picturedAsana>>;

export interface ShownNewer {
  /** Undefined when the old drawing could not be loaded. Nothing is shown in its place. */
  readonly before: Pictured | undefined;
  readonly after: Pictured;
  /** Of the sheet that they are for. An asana has none of its own. */
  readonly style?: StyleId;
  readonly differences: readonly string[];
  /** What the check of the body has against the result. */
  readonly problems: readonly string[];
}

const fetched = async (hash: ContentHash, sheet: Source, versions: Versions): Promise<Source | undefined> => {
  await versions.bring((await readWork('sheet', sheet)).document);
  for (const pose of versions.poses()) {
    if (await contentHash(pose) === hash) return { text: serializePose(pose) };
  }
  return undefined;
};

const ABOUT_THE_BODY = ['joint-range', 'joint-cannot', 'cervical-rotation', 'cervical-bend'] as const;

type BodyIssue = Extract<Issue, { readonly code: typeof ABOUT_THE_BODY[number] }>;

const isAboutTheBody = (issue: Issue): issue is BodyIssue => ABOUT_THE_BODY.some((code) => code === issue.code);

/** Only what no body can do. The other findings are about how a file is written. */
const problemWords = (issue: Issue): string[] => {
  if (issue.severity !== 'error' || !isAboutTheBody(issue)) return [];
  const { bone, channel, measured, limit } = issue;
  const [far, most] = [Math.round(Math.abs(measured)), Math.round(Math.abs(limit))];
  return [`The ${jointName(bone, channel)} is bent or turned by ${far} degrees, and a trained body reaches ${most}.`];
};

const problemsOf = async (source: Source): Promise<readonly string[]> =>
  validatePose(completePose((await readWork('pose', source)).document)).flatMap(problemWords);

const styleIn = ({ text }: Source): Pick<ShownNewer, 'style'> => {
  const document = checkedDocument(text);
  if (document.kind !== 'sheet') return {};
  const { print: { style } } = completeSheet(document);
  return { style };
};

export const picturedNewer = async (source: Source, { old, next }: NewerDrawing, versions: Versions): Promise<ShownNewer> => {
  const before = typeof old === 'string' ? await fetched(old, source, versions) : old;
  return {
    ...styleIn(source), before: before && await picturedAsana(before), after: await picturedAsana(next),
    differences: before === undefined ? [] : await differencesBetween(before, next), problems: await problemsOf(next),
  };
};

/** The same asana or sheet with this one newer drawing, and nothing else changed. */
export const withNewer = async (source: Source, { id, as, old, next, present }: NewerDrawing): Promise<Source> => {
  if (checkedDocument(source.text).kind === 'pose') return next;
  const { document, bases = [] } = await readWork('sheet', source);
  const text = writeWork(await setPins(document, [{ id, as, pose: checkedDocument(present.text) as AnyPose }]));
  // An asana that goes out of the sheet may be what a variation in it is made from. The store keeps those that are needed.
  const gone = typeof old === 'string' || old.base !== undefined ? [] : [old.text];
  return { text, bases: [...bases, ...gone, ...(as === 'base' ? [present.text] : []), ...(present.base === undefined ? [] : [present.base])] };
};
