import { computed } from '@preact/signals';
import { completePose, renderSvg, validatePose, type Issue, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { checked, type Checked } from './checked.js';
import { pose, styleId, styleOverride } from './doc.js';

/**
 * The one gate between the pose being edited and everything that draws it:
 * doc -> checked pose -> svg -> anatomy issues, each layer memoized by signals.
 */
export const parsed = computed<Checked<PoseSpec>>(() => checked(() => completePose(pose.value)));

export const previewSvg = computed<string>(() => {
  const { spec } = parsed.value;
  if (spec === undefined) return '';
  try {
    return renderSvg(
      { ...spec, physics: 'none' },
      { style: styleId.value, styleOverride: styleOverride(), width: 600, height: 720, background: 'none' },
    );
  } catch (error) {
    console.error('[asanakit] render failed', error);
    return '';
  }
});

export const issues = computed<readonly Issue[]>(() => {
  const { spec } = parsed.value;
  if (spec === undefined) return [];
  try {
    return validatePose({ ...spec, physics: 'none' });
  } catch (error) {
    console.error('[asanakit] validate failed', error);
    return [];
  }
});
