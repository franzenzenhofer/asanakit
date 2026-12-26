import type { JSX } from 'preact';
import type { ReadSection } from '../../engine/sheet-reading.js';
import { Select } from '../../ui/select.js';
import type { Adding } from './use-adding.js';
import { sectionName } from './words.js';

interface TargetSelectProps {
  readonly sections: readonly ReadSection[];
  readonly adding: Adding;
}

/** Which section gets the next asana. Nothing where there is no choice. */
export const TargetSelect = ({ sections, adding: { target, aim } }: TargetSelectProps): JSX.Element | null => {
  if (sections.length < 2) return null;
  const choices = sections.map(({ name }, index) => ({ value: String(index), label: sectionName(name, index) }));
  return <Select label="Add to" choices={choices} chosen={String(target)} onChoose={(index) => aim(Number(index))} />;
};
