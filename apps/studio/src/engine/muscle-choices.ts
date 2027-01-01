/** The muscles that an asana names, for the tab Precise. */
import { muscleAndSide, MUSCLE_IDS, MUSCLES, reduce, STYLE_NAMES, type MuscleDef, type MuscleId, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';

export { muscleAndSide };
export type { MuscleEntry, MuscleId, MuscleSide } from '@franzenzenhofer/asanakit-engine';

/** The only style that draws them, by its name. */
export const STYLE_WITH_MUSCLES = STYLE_NAMES.anatomy;

/** What a muscle does in an asana. One can do both. */
export type MuscleWork = 'engaged' | 'stretched';

const REGIONS: Readonly<Record<MuscleDef['region'], string>> = { upper: 'Upper body', core: 'Trunk', lower: 'Lower body' };

export interface MuscleGroup {
  readonly label: string;
  readonly muscles: readonly MuscleDef[];
}

export const MUSCLE_GROUPS: readonly MuscleGroup[] = (Object.keys(REGIONS) as MuscleDef['region'][]).map((region) => ({
  label: REGIONS[region], muscles: MUSCLE_IDS.map((id) => MUSCLES[id]).filter((muscle) => muscle.region === region),
}));

export const isNamed = ({ muscles }: PoseSpecInput, work: MuscleWork, muscle: MuscleId): boolean => muscles?.[work]?.includes(muscle) ?? false;

export const withMuscleToggled = (asana: PoseSpecInput, work: MuscleWork, muscle: MuscleId): PoseSpecInput =>
  reduce(asana, { type: 'set-muscle', list: work, muscle, on: !isNamed(asana, work, muscle) });
