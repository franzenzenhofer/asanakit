/** What a teacher does to a sheet, as edits for its session. */
import {
  addSection, addStep, completePose, applyVariation, isVariation, parsePose, placePoseEntry, type CameraInput, type ContentHash, type PoseEntryInput, type PoseSpec, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { checkedDocument } from './documents.js';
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
  const written = checkedDocument(text);
  if (written.kind === 'sheet') throw new Error(`"${written.id}" is no asana`);
  if (!isVariation(written)) return { pose: written, hash, isOwn: true, entry: written };
  if (base === undefined) throw new Error(`the variation "${written.id}" needs the text of its base`);
  return { pose: completePose(applyVariation(parsePose(base), written)), hash, isOwn: true, entry: written, base };
};

/** For a sheet whose last section was taken out. */
const FIRST_SECTION = 'Practice';

export interface Addition {
  /** The index of the section. */
  readonly section: number;
  readonly asana: PickableAsana;
  /** Of the variations that the sheet has already. */
  readonly bases: readonly string[];
  /** From where it was seen when it was picked, if that is not from where the asana itself is seen. */
  readonly camera?: CameraInput;
}

/**
 * Puts an asana at the end of a section. One that has a left and a right is practised on both sides, because that is how it
 * is taught, and whoever wants one side alone says so at the step. How long it is held nobody has said yet.
 */
export const addAsana = async (sheet: SheetSpecInput, { section, asana, bases, camera }: Addition): Promise<SheetSpecInput> => {
  const atHand = [asana.pose, ...[...bases, ...(asana.base === undefined ? [] : [asana.base])].map((text) => parsePose(text))];
  const placed = await placePoseEntry(sheet, asana.entry, atHand);
  const ready = (sheet.sections ?? []).length === 0 ? addSection(placed.sheet, FIRST_SECTION) : placed.sheet;
  return addStep(ready, section, {
    pose: placed.id, ...(asana.pose.shows === undefined ? {} : { side: 'both' }), ...(camera === undefined ? {} : { camera }),
  });
};
