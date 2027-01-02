/** Opens what the address of the editor leads to: an asana by its page, or the one that a step of a sheet shows. */
import { libraryPose } from '../../engine/library.js';
import { hashOf } from '../../engine/membership.js';
import { readSheet } from '../../engine/sheet-reading.js';
import { asanaSource, entryAt } from '../../engine/step-asana.js';
import type { StepPlace } from '../../engine/step-edits.js';
import { readWork, type Source, type Work } from '../../engine/work.js';
import { stepDraft } from '../../remix/find-draft.js';
import { formatRoute, parseRoute, type KnownRoute } from '../../router.js';
import type { DraftSource } from '../../store/draft-record.js';
import { openDraft, type DraftSession, type Draftable, type DraftState } from '../../store/draft-session.js';
import { objectStore } from '../../store/opened.js';
import { poseAt } from '../builder/places.js';
import { findWork } from '../sheet/load-sheet.js';
import { createDesk } from '../work/leaving.js';

export type EditorRoute = Extract<KnownRoute, { readonly page: 'asana-editor' | 'asana-editor-save' | 'sheet-asana' | 'sheet-asana-save' }>;

/** The editor without the list "Save to" over it. */
export const editorPage = (route: EditorRoute): EditorRoute =>
  ('step' in route ? { ...route, page: 'sheet-asana' } : { ...route, page: 'asana-editor' });

/** The list over the editor. */
export const listPage = (route: EditorRoute): EditorRoute =>
  ('step' in route ? { ...route, page: 'sheet-asana-save' } : { ...route, page: 'asana-editor-save' });

/** The sheet that the asana was opened from. */
interface AroundIt {
  readonly id: string;
  readonly name: string;
  readonly numbers: readonly number[];
  /** The step as it is now. Missing when the sheet is not one of the teacher, so nothing is put into it. */
  readonly at?: NonNullable<DraftSource['at']>;
}

/** An asana that is open in the editor. */
export interface OpenDraft {
  readonly session: DraftSession;
  /** As it was opened. */
  readonly original: Source;
  /** A Save puts this one into a sheet as it is, and changes of it into a variation. */
  readonly isMine: boolean;
  readonly sheet?: AroundIt;
  /** What it was made from is nowhere else any more, so the draft is the one place that has it. */
  readonly isAlone?: boolean;
  /** The address of its editor. */
  readonly key: string;
  readonly close: () => Promise<DraftState>;
}

const opened = async (key: string, asana: Draftable, sheet?: AroundIt): Promise<OpenDraft> => {
  const session = await openDraft(await objectStore(), asana);
  const { original, isMine } = asana;
  return { session, original, isMine, ...(sheet === undefined ? {} : { sheet }), key, close: () => session.close() };
};

const openPage = async (key: string, id: string): Promise<OpenDraft | undefined> => {
  const found = await findWork('pose', id);
  if (found !== undefined) return opened(key, { source: { id, hash: await hashOf(found.source) }, original: found.source, isMine: found.origin === 'made-here' });
  // What it was made from can be gone, such as an asana that came by a link, and so can the step where it was begun. The draft has all of it.
  const draft = await (await objectStore()).draft(id);
  if (draft === undefined) return undefined;
  const isAlone = await findWork('pose', draft.source.id) === undefined;
  return { ...await opened(key, { source: draft.source, original: draft.start, isMine: false }), isAlone };
};

interface StepOfSheet {
  readonly work: Work<'sheet'>;
  readonly place: StepPlace;
  readonly sheet: AroundIt;
}

const draftOfStep = async ({ work: { document }, sheet: { at } }: StepOfSheet, id: string): Promise<DraftSource | undefined> => {
  if (at === undefined) return undefined;
  const { drafts } = await (await objectStore()).drafts();
  return stepDraft(drafts, { id, at }, (one) => poseAt(document, one))?.source;
};

const openStep = async (key: string, { id, section, step }: Extract<EditorRoute, StepPlace>): Promise<OpenDraft | undefined> => {
  const found = await findWork('sheet', id);
  if (found === undefined) return undefined;
  const reading = await readSheet(found.source);
  const shown = reading.sections[section]?.steps[step];
  // Without a figure nobody knows what would be changed.
  if (shown === undefined || 'missing' in shown.figure) return undefined;
  const place = { section, step };
  const work = await readWork('sheet', found.source);
  const around: AroundIt = {
    id, name: work.document.name, numbers: shown.words.numbers, ...(found.origin === 'made-here' ? { at: { sheet: id, place } } : {}),
  };
  const entry = entryAt(work.document, place);
  const original = await asanaSource(work.document, entry, { pose: shown.figure.pose, bases: work.bases ?? [] });
  const stored = await (await objectStore()).read('pose', entry.id);
  // One that a sheet of the teacher alone has is changed itself too.
  const isMine = stored === undefined ? around.at !== undefined && libraryPose(entry.id) === undefined : stored.origin === 'made-here';
  const source = await draftOfStep({ work, place, sheet: around }, entry.id)
    ?? { id: entry.id, hash: await hashOf(original), ...(around.at === undefined ? {} : { at: around.at }) };
  return opened(key, { source, original, isMine }, around);
};

const openAt = (key: string): Promise<OpenDraft | undefined> => {
  const route = parseRoute(key) as EditorRoute;
  return 'step' in route ? openStep(key, route) : openPage(key, route.id);
};

/** Work is known here by the address of its editor, because a draft keeps that for as long as it is one. */
export const draftDesk = createDesk({ find: openAt, pageFor: (key) => parseRoute(key) as EditorRoute });

export const draftKey = (route: EditorRoute): string => formatRoute(editorPage(route));
