import { useState } from 'preact/hooks';
import { chosenParts, everything, NOTHING, type Ticked } from '../../engine/insert-choice.js';
import { isMissingDrawing, type OpenedParts } from '../../engine/insert-parts.js';
import type { Inserting } from './use-inserting.js';

export interface Choosing {
  readonly ticked: Ticked;
  readonly onTick: (ticked: Ticked) => void;
  /** The index that the first section has afterwards, as text because a select gives it so. */
  readonly at: string;
  readonly onPlace: (at: string) => void;
  /** `failed`: a drawing is missing, and nothing was inserted. */
  readonly progress: 'choosing' | 'inserting' | 'failed';
  readonly insert: () => Promise<void>;
}

/** What somebody has ticked and where it goes: to the end, until another place is chosen. */
export const useChoosing = ({ purpose, sections, onInsert }: Pick<Inserting, 'purpose' | 'sections' | 'onInsert'>, from: OpenedParts): Choosing => {
  const counts = from.sections.map(({ steps }) => steps.length);
  const [ticked, onTick] = useState(purpose === 'start' ? everything(counts) : NOTHING);
  const [at, onPlace] = useState(String(sections.length));
  const [progress, setProgress] = useState<Choosing['progress']>('choosing');
  const insert = async (): Promise<void> => {
    setProgress('inserting');
    try {
      await onInsert({ from, parts: chosenParts(ticked, counts), at: Number(at) });
    } catch (error) {
      if (!isMissingDrawing(error)) throw error;
      setProgress('failed');
    }
  };
  return { ticked, onTick, at, onPlace, progress, insert };
};
