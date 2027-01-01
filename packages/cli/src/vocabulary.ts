import {
  BONE_IDS, BREATHS, CAMERA_PRESET_IDS, DRISHTI_IDS, DRISHTIS, JOINT_AXES, LANDMARK_IDS, MUSCLE_ENTRIES, muscleAndSide, muscleName, MUSCLES, ORIENTATIONS,
  PAPER_IDS, PAPERS, RECOMMENDED_FAMILIES, STEP_SIDES, STYLE_IDS, STYLE_NAMES,
} from '@franzenzenhofer/asanakit-engine';

/** What `asanakit vocab` prints: every word the format has a list for, so a program can write a file without guessing. */
export const vocabulary = {
  joints: BONE_IDS,
  jointAxes: JOINT_AXES,
  landmarks: LANDMARK_IDS,
  muscles: MUSCLE_ENTRIES.map((id) => ({ id, label: muscleName(id), region: MUSCLES[muscleAndSide(id).muscle].region })),
  styles: STYLE_IDS.map((id) => ({ id, label: STYLE_NAMES[id] })),
  cameras: CAMERA_PRESET_IDS,
  breaths: BREATHS,
  sides: STEP_SIDES,
  drishtis: DRISHTI_IDS.map((id) => ({ id, label: DRISHTIS[id] })),
  recommendedFamilies: RECOMMENDED_FAMILIES,
  papers: PAPER_IDS.map((id) => PAPERS[id]),
  orientations: ORIENTATIONS,
};
