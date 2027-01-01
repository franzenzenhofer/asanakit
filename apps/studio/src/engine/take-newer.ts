/** The two drawings side by side, and what the yes to the newer one makes of the asana or the sheet. */
import {
  completePose, completeSheet, contentHash, serializePose, setPins, validatePose, type AnyPose, type ContentHash, type Issue, type IssueCode, type StyleId,
} from '@franzenzenhofer/asanakit-engine';
import { differencesBetween } from './differences.js';
import { checkedDocument } from './documents.js';
import { isAboutBody, issueWords } from './issue-words.js';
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

const ABOUT_THE_BODY: ReadonlySet<IssueCode> = new Set(['joint-range', 'joint-cannot', 'cervical-rotation', 'cervical-bend']);

/** Only what no body can do. The other findings are about how a file is written. */
const isImpossible = ({ severity, code }: Issue): boolean => severity === 'error' && ABOUT_THE_BODY.has(code);

const problemsOf = async (source: Source): Promise<readonly string[]> =>
  validatePose(completePose((await readWork('pose', source)).document)).filter(isImpossible).filter(isAboutBody).map(issueWords);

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
