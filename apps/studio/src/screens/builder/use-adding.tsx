import type { RefObject } from 'preact';
import { useState } from 'preact/hooks';
import type { PickableAsana } from '../../engine/sheet-edits.js';
import type { ReadSection } from '../../engine/sheet-reading.js';
import { useSteady } from '../../ui/use-steady.js';
import type { OpenWork } from './builder-head.js';
import { addedWords, sectionName } from './words.js';
import type { Sheet } from './workbench.js';

export interface Adding {
  /** The index of the section that gets the next asana. */
  readonly target: number;
  readonly aim: (section: number) => void;
  readonly add: (asana: PickableAsana) => void;
  /** What was added last, as long as nothing else has changed since. */
  readonly said: string | undefined;
}

const showLastStep = (place: HTMLElement | null, section: number): void =>
  place?.children[section]?.querySelector('.object-row:last-child')?.scrollIntoView({ block: 'nearest' });

/** Asanas go to the end of the last section, until somebody chooses another one. */
export const useAdding = ({ bench, state }: OpenWork, place: RefObject<HTMLDivElement>): Adding => {
  const { sections } = bench.look();
  const [aimed, setAimed] = useState<{ readonly section: number; readonly count: number }>();
  const [last, setLast] = useState<{ readonly text: string; readonly document: Sheet }>();
  // Among other sections the same number is another place.
  const target = aimed?.count === sections.length ? aimed.section : Math.max(0, sections.length - 1);

  const add = async (asana: PickableAsana): Promise<void> => {
    await bench.add(asana, target);
    const at: ReadSection | undefined = bench.look().sections[target];
    setLast({ text: addedWords(asana.pose.name, sectionName(at?.name ?? '', target)), document: bench.session.state.document });
    // When the step is on the page.
    requestAnimationFrame(() => showLastStep(place.current, target));
  };

  return {
    target,
    aim: (section) => setAimed({ section, count: sections.length }),
    add: useSteady((asana: PickableAsana) => void add(asana)),
    said: last?.document === state.document ? last.text : undefined,
  };
};
