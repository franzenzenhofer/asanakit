/** What a teacher does to a sheet, as edits for its session. */
import {
  addSection, addStep, completePose, applyVariation, isVariation, parsePose, placePoseEntry, swapPose,
  type CameraInput, type ContentHash, type PoseEntryInput, type PoseSpec, type SheetSpecInput, type StepPlace,
} from '@franzenzenhofer/asanakit-engine';
import { checkedDrawn } from './documents.js';
import type { HashedPose } from './library.js';
import type { Source } from './work.js';

export { addSection, removeSection, renameSection, repeatSection } from '@franzenzenhofer/asanakit-engine';

/** An asana that somebody can put into a sheet. */
export interface PickableAsana {
  readonly pose: PoseSpec;
  readonly hash: ContentHash;
  readonly isOwn: boolean;
  /** As the sheet stores it: one of the library by its hash, one of the teacher with everything it says. */
  readonly entry: PoseEntryInput;
  /** Of a variation: the text of the asana it was made from. The session needs it to store the sheet. */
  readonly base?: string;
}

export const bundledAsana = ({ pose, hash }: HashedPose): PickableAsana => ({ pose, hash, isOwn: false, entry: { id: pose.id, hash } });

/** For an asana that the store could read. */
export const ownAsana = ({ text, base, hash }: Source & Pick<HashedPose, 'hash'>): PickableAsana => {
  const written = checkedDrawn(text);
  if (written.kind === 'sheet') throw new Error(`"${written.id}" is no asana`);
  if (!isVariation(written)) return { pose: written, hash, isOwn: true, entry: written };
  if (base === undefined) throw new Error(`the variation "${written.id}" needs the text of its base`);
  return { pose: completePose(applyVariation(parsePose(base), written)), hash, isOwn: true, entry: written, base };
};

/** For a sheet whose last section was taken out. */
const FIRST_SECTION = 'Practice';

interface Incoming {
  readonly asana: PickableAsana;
  /** Of the variations that the sheet has already. */
  readonly bases: readonly string[];
}

export interface Addition extends Incoming {
  /** The index of the section. */
  readonly section: number;
  /** From where it was seen when it was picked, if that is not from where the asana itself is seen. */
  readonly camera?: CameraInput;
}

/** What the entries of the sheet and the new one are read with. */
const atHandFor = ({ asana, bases }: Incoming): readonly PoseSpec[] =>
  [asana.pose, ...[...bases, ...(asana.base === undefined ? [] : [asana.base])].map((text) => parsePose(text))];

/**
 * Puts an asana at the end of a section. One that has a left and a right is practised on both sides, because that is how it
 * is taught, and whoever wants one side alone says so at the step. How long it is held nobody has said yet.
 */
export const addAsana = async (sheet: SheetSpecInput, { section, asana, bases, camera }: Addition): Promise<SheetSpecInput> => {
  const placed = await placePoseEntry(sheet, asana.entry, atHandFor({ asana, bases }));
  const ready = (sheet.sections ?? []).length === 0 ? addSection(placed.sheet, FIRST_SECTION) : placed.sheet;
  return addStep(ready, section, {
    pose: placed.id, ...(asana.pose.shows === undefined ? {} : { side: 'both' }), ...(camera === undefined ? {} : { camera }),
  });
};

/**
 * Shows another asana at these steps, with all that was said about them. Only the label goes, which was a name for the old one, and
 * the side when the new one has no left and right.
 */
export const swapAsana = (sheet: SheetSpecInput, places: readonly StepPlace[], incoming: Incoming): Promise<SheetSpecInput> =>
  swapPose(sheet, places, incoming.asana.entry, atHandFor(incoming));
