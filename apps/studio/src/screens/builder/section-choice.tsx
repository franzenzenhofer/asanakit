import type { JSX } from 'preact';
import type { ReadSection } from '../../engine/sheet-reading.js';
import type { StepPlace } from '../../engine/step-edits.js';
import { pressed } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { countWords } from '../words.js';
import { goingWords, sectionName, type Group } from './words.js';

interface SectionChoiceProps {
  readonly sections: readonly ReadSection[];
  /** The steps that are to move, and what they are called. */
  readonly places: readonly StepPlace[];
  readonly group: Group;
  readonly onPick: (section: number) => void;
  readonly onClose: () => void;
}

/** The sections that steps can go to: all but the one that has all of them already. */
export const SectionChoice = ({ sections, places, group, onPick, onClose }: SectionChoiceProps): JSX.Element => (
  <Dialog title="Move to section" onClose={onClose}>
    <p class="picked-asana">{goingWords(group)}</p>
    <ul class="section-choice">
      {sections.map(({ name, steps }, index) => !places.every(({ section }) => section === index) && (
        <li key={index}>
          <button type="button" class="section-button" onClick={pressed(() => onPick(index))}>
            <span class="section-name">{sectionName(name, index)}</span>
            <span class="section-rounds">{countWords(steps.length, 'asana')}</span>
          </button>
        </li>
      ))}
    </ul>
  </Dialog>
);
