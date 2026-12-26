import { useState } from 'preact/hooks';
import type { PickableAsana } from '../../engine/sheet-edits.js';
import type { ReadStep } from '../../engine/sheet-reading.js';
import { stepDetails, type StepPlace } from '../../engine/step-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import type { Swapping } from './swap.js';
import type { Deeds } from './use-deeds.js';
import type { UsedOpening } from './use-opening.js';
import { swappedWords } from './words.js';
import type { OpenWork } from './workbench.js';

interface SwappingProps {
  readonly work: OpenWork;
  readonly opening: UsedOpening;
  readonly deeds: Deeds;
}

interface UsedSwapping {
  /** Asks which asana is to take the place of the one at this step. It stays the same function. */
  readonly onSwap: (place: StepPlace) => void;
  readonly swapping: Swapping | undefined;
}

/** Another asana for one step. The step stays open, because what was said about it may not suit the new one. */
export const useSwapping = ({ work: { bench, state: { document } }, opening, deeds }: SwappingProps): UsedSwapping => {
  const [place, setPlace] = useState<StepPlace>();
  const step: ReadStep | undefined = place && bench.look().sections[place.section]?.steps[place.step];
  const onClose = (): void => setPlace(undefined);

  const swap = (at: StepPlace, old: string, asana: PickableAsana): Promise<void> => {
    const { session } = bench;
    const { document: before } = session.state;
    const losesSide = asana.pose.shows === undefined && stepDetails(before, at).side !== 'none';
    return bench.swap(asana, at, () => {
      const { document: after } = session.state;
      if (after === before) return;
      deeds.tell(swappedWords({ old, now: asana.pose.name, losesSide }));
      opening.openMoved(after, at);
    });
  };

  const onPick = (at: StepPlace, old: string) => (asana: PickableAsana): void => {
    onClose();
    void swap(at, old, asana);
  };

  return {
    onSwap: useSteady((next: StepPlace) => setPlace(next)),
    swapping: place && step && {
      sheet: document, place, pose: 'missing' in step.figure ? undefined : step.figure.pose, name: step.words.name, onPick: onPick(place, step.words.name), onClose,
    },
  };
};
