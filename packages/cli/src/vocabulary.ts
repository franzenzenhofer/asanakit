import {
  BONE_IDS, BREATHS, CAMERA_PRESET_IDS, DRISHTI_IDS, DRISHTIS, LANDMARK_IDS, MUSCLE_IDS, MUSCLES, PAPER_IDS, PAPERS,
  RECOMMENDED_FAMILIES, STEP_SIDES, STYLE_IDS, STYLES,
} from '@franzenzenhofer/asanakit-engine';

/** What `asanakit vocab` prints: every word the format has a list for, so a program can write a file without guessing. */
export const vocabulary = {
  joints: BONE_IDS,
  jointAxes: ['flex', 'extend', 'abduct', 'adduct', 'twist', 'externalRotation', 'internalRotation'],
  landmarks: LANDMARK_IDS,
  muscles: MUSCLE_IDS.map((id) => ({ id, label: MUSCLES[id].label, region: MUSCLES[id].region })),
  styles: STYLE_IDS.map((id) => ({ id, label: STYLES[id].label })),
  cameras: CAMERA_PRESET_IDS,
  breaths: BREATHS,
  sides: STEP_SIDES,
  drishtis: DRISHTI_IDS.map((id) => ({ id, label: DRISHTIS[id] })),
  recommendedFamilies: RECOMMENDED_FAMILIES,
  papers: PAPER_IDS.map((id) => PAPERS[id]),
};
