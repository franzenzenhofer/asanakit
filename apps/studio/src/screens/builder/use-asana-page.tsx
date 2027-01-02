import { useCallback } from 'preact/hooks';
import type { StepPlace } from '../../engine/step-edits.js';
import { stepDraft } from '../../remix/find-draft.js';
import { goTo } from '../../router.js';
import type { ObjectStore } from '../../store/objects.js';
import type { Session } from '../../store/session.js';
import { useKept } from '../../ui/use-kept.js';
import { useStored } from '../use-stored.js';
import type { BuilderRoute } from './builder-route.js';
import { poseAt } from './places.js';
import type { OpenWork } from './workbench.js';

/** The way to the editor for the asana of a step, and back. */
export interface AsanaPage {
  /** The step whose asana was changed just now. */
  readonly backAt: StepPlace | undefined;
  readonly open: (place: StepPlace) => void;
}

/** Whoever comes back finds the step open. */
export const useAsanaPage = ({ bench }: OpenWork, { id }: BuilderRoute): AsanaPage => {
  const { value: backAt, keep } = useKept<StepPlace | undefined>('edited step', undefined);
  const open = async (place: StepPlace): Promise<void> => {
    // The editor reads the sheet out of the store. A copy that was made a moment ago is there under an id of its own.
    const { saving, stored } = await bench.save();
    if (saving === 'failed') return;
    keep(place);
    goTo({ page: 'sheet-asana', id: stored?.id ?? id, ...place });
  };
  return { backAt, open: (place) => void open(place) };
};

const loadDrafts = (store: ObjectStore): ReturnType<ObjectStore['drafts']> => store.drafts();

/** Whether the asana of this step was changed and is not saved yet. */
export const useStepDraft = (session: Session<'sheet'>, place: StepPlace): boolean => {
  const { answer } = useStored(useCallback(loadDrafts, []));
  const { document, stored } = session.state;
  const id = poseAt(document, place);
  if (answer === undefined || 'fault' in answer || stored === undefined || id === undefined) return false;
  return stepDraft(answer.value.drafts, { id, at: { sheet: stored.id, place } }, (at) => poseAt(document, at)) !== undefined;
};
