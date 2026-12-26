import { useMemo, useState } from 'preact/hooks';
import { isOnlyHere } from '../../engine/step-asana.js';
import type { StepPlace } from '../../engine/step-edits.js';
import type { ObjectStore } from '../../store/objects.js';
import { useSteady } from '../../ui/use-steady.js';
import { useStored } from '../use-stored.js';
import type { Sheet } from './workbench.js';

/** The asanas that live in this sheet alone. */
export interface OnlyHere {
  /** It stays the same set as long as it says the same. */
  readonly ids: ReadonlySet<string>;
  /** The step whose asana somebody asks about. */
  readonly asked: StepPlace | undefined;
  readonly onClose: () => void;
}

const NONE: ReadonlySet<string> = new Set();

const keptIds = async (store: ObjectStore): Promise<string> =>
  (await store.refs()).flatMap(({ kind, id }) => (kind === 'pose' ? [id] : [])).join(' ');

/** Nothing is said before My work has answered. */
export const useOnlyHere = ({ poses = [] }: Sheet): { readonly onlyHere: OnlyHere; readonly onOnlyHere: (place: StepPlace) => void } => {
  const [asked, setAsked] = useState<StepPlace>();
  const { answer } = useStored(keptIds);
  const kept = answer && 'value' in answer ? answer.value : undefined;
  const ids = useMemo(() => {
    if (kept === undefined) return NONE;
    const all = new Set(kept.split(' '));
    return new Set(poses.filter((entry) => isOnlyHere(entry, all)).map(({ id }) => id));
  }, [poses, kept]);
  return { onlyHere: { ids, asked, onClose: () => setAsked(undefined) }, onOnlyHere: useSteady((place: StepPlace) => setAsked(place)) };
};
