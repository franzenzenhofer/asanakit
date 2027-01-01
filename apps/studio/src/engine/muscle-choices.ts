/** The muscles that an asana names, for the tab Precise. */
import {
  MUSCLE_ENTRIES, MUSCLE_IDS, muscleAndSide, muscleEntry, MUSCLES, namedSides, reduce, STYLE_NAMES, type MuscleDef, type MuscleId, type MuscleSide, type PoseSpecInput,
} from '@franzenzenhofer/asanakit-engine';

export { MUSCLE_ENTRIES, muscleAndSide };
export type { MuscleEntry, MuscleId, MuscleSide } from '@franzenzenhofer/asanakit-engine';

/** The only style that draws them, by its name. */
export const STYLE_WITH_MUSCLES = STYLE_NAMES.anatomy;

/** What a muscle does in an asana. One can do both. */
export type MuscleWork = 'engaged' | 'stretched';

/** What a tick in the list means: this work, on this side. */
export interface MuscleAim {
  readonly work: MuscleWork;
  readonly side: MuscleSide;
}

const REGIONS: Readonly<Record<MuscleDef['region'], string>> = { upper: 'Upper body', core: 'Trunk', lower: 'Lower body' };

export interface MuscleGroup {
  readonly label: string;
  readonly muscles: readonly MuscleDef[];
}

export const MUSCLE_GROUPS: readonly MuscleGroup[] = (Object.keys(REGIONS) as MuscleDef['region'][]).map((region) => ({
  label: REGIONS[region], muscles: MUSCLE_IDS.map((id) => MUSCLES[id]).filter((muscle) => muscle.region === region),
}));

/** `mixed` when both sides are meant and the asana names one of them. A muscle in the middle of the body has no sides, so it is named or not. */
export const isNamed = ({ muscles }: PoseSpecInput, { work, side }: MuscleAim, muscle: MuscleId): boolean | 'mixed' => {
  const named = namedSides(muscles?.[work] ?? [], muscle);
  const aimed = muscleAndSide(muscleEntry(muscle, side)).side;
  if (aimed !== 'both') return named.includes(aimed);
  return named.length === 1 ? 'mixed' : named.length > 1;
};

export const withMuscleToggled = (asana: PoseSpecInput, aim: MuscleAim, muscle: MuscleId): PoseSpecInput =>
  reduce(asana, { type: 'set-muscle', list: aim.work, muscle: muscleEntry(muscle, aim.side), on: isNamed(asana, aim, muscle) !== true });
