/** Sentences of the asana editor. */
import type { BodyRegion } from '../../engine/borrowed.js';
import type { BodyProp } from '../../engine/ready-props.js';
import type { FigureView } from '../../engine/render.js';
import type { Choice } from '../../ui/choice.js';
import type { StoreFault } from '../../store/faults.js';
import { stepsWords } from '../words.js';
import { unsavedWords } from '../work/words.js';

export const NO_OWN_VARIATIONS = 'Your own asanas cannot be opened, so the variations you made are not offered.';

/** Below the command that mirrors: what it did, or why it has nothing to do. */
export const sideWords = ({ isSided, shows }: { readonly isSided: boolean; readonly shows: FigureView['pose']['shows'] }): string => {
  if (!isSided) return 'Left and right are alike in this asana.';
  return shows === undefined ? '' : `This is the ${shows} side.`;
};

export const PROP_NAMES: Readonly<Record<BodyProp, string>> = {
  block: 'Block', strap: 'Strap', wall: 'Wall', chair: 'Chair', bolster: 'Bolster', blanket: 'Blanket',
};

/** What an asana has to have before a prop is of use in it. A wall can stand behind everybody. */
export const PROP_NEEDS: Readonly<Partial<Record<BodyProp, string>>> = {
  block: 'Needs a hand on the floor that is free to lift',
  strap: 'Needs a hand just short of a foot, or raised hands a little apart',
  chair: 'Needs hips as high as a seat',
  bolster: 'Needs room under the chest or the hips',
  blanket: 'Needs hips, knees or head on the floor',
};

export const REGIONS: readonly Choice<BodyRegion>[] = [
  { value: 'arms', label: 'Arms' }, { value: 'legs', label: 'Legs' }, { value: 'upper-body', label: 'Upper body' }, { value: 'head', label: 'Head' },
];

const REGION_WORDS: Readonly<Record<BodyRegion, string>> = { arms: 'arms', legs: 'legs', 'upper-body': 'upper body', head: 'head' };

/** "Take the arms from", above the pictures of the asanas. */
export const takeFromWords = (region: BodyRegion): string => `Take the ${REGION_WORDS[region]} from`;

/** From the first change until it is saved or discarded. */
export const DRAFT = 'Draft, not saved yet';

/** The step that the asana was opened from. */
export const inSheetWords = (sheet: string, numbers: readonly number[]): string => `In '${sheet}', ${stepsWords(numbers)}`;

export const TEXT_NOT_FINISHED = 'The text under Precise is not an asana yet. Finish it there, or give it up, then save.';

const IN_ANOTHER_TAB: Partial<Record<StoreFault['code'], string>> = {
  'changed-elsewhere': 'Another tab has changed this draft too. What you see here is only on this page.',
  taken: 'Another tab has changed this asana too. What you see here is only on this page.',
  gone: 'Another tab has saved or discarded this draft. What you see here is only on this page.',
};

/** Why the draft could not be stored. */
export const draftFaultWords = (fault: StoreFault): string => IN_ANOTHER_TAB[fault.code] ?? unsavedWords(fault);
