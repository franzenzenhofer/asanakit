import { BONE_IDS, type BoneId } from '@franzenzenhofer/asanakit-engine';

const isBoneId = (value: string): value is BoneId => (BONE_IDS as readonly string[]).includes(value);

/** What a finger aims at: the line of a bone, or the oval of the head, which is a group of several shapes. */
const shapeOf = (drawn: SVGElement): SVGElement => {
  if (!(drawn instanceof SVGGElement)) return drawn;
  const oval = drawn.querySelector<SVGElement>('[data-part="head"]');
  if (oval === null) throw new Error(`The drawing of the bone "${drawn.getAttribute('data-bone')}" has no shape to tap`);
  return oval;
};

/**
 * Bone strokes are thin; clone each one as a fat transparent stroke so a
 * fingertip can select it. Repeated taps in the same spot cycle through
 * overlapping bones (a folded pose stacks several under one finger).
 */
export const attachHitTargets = (svg: SVGSVGElement): void => {
  for (const drawn of [...svg.querySelectorAll<SVGElement>('[data-bone]')]) {
    if (drawn.classList.contains('bone-hit')) continue;
    const hit = shapeOf(drawn).cloneNode(false) as SVGElement;
    hit.setAttribute('data-bone', drawn.getAttribute('data-bone') ?? '');
    hit.removeAttribute('data-part');
    hit.classList.add('bone-hit');
    hit.removeAttribute('style');
    // Screen-space stroke width: a fingertip-sized target no matter how the viewBox scales down.
    hit.setAttribute('vector-effect', 'non-scaling-stroke');
    // The oval lies over the targets of all lines: a tap into the head means the head, not the neck whose
    // fingertip-wide target reaches into it. The lines are the next taps in the same spot.
    if (drawn instanceof SVGGElement) drawn.parentNode?.append(hit);
    else drawn.after(hit);
  }
};

export const markSelected = (svg: SVGSVGElement, bone: BoneId | null): void => {
  for (const line of [...svg.querySelectorAll<SVGElement>('[data-bone]')]) {
    const mine = bone !== null && line.getAttribute('data-bone') === bone && !line.classList.contains('bone-hit');
    line.classList.toggle('bone-selected', mine);
  }
};

export const boneAtPoint = (lastHit: BoneId | null, x: number, y: number, svg: SVGSVGElement): BoneId | null => {
  const candidates = document
    .elementsFromPoint(x, y)
    .filter((el): el is SVGElement => el instanceof SVGElement && el.hasAttribute('data-bone') && svg.contains(el))
    .map((el) => el.getAttribute('data-bone') ?? '')
    .filter(isBoneId);
  const unique = [...new Set(candidates)];
  if (unique.length === 0) return null;
  // Tap again on the same stack: cycle to the next bone underneath.
  const index = lastHit === null ? -1 : unique.indexOf(lastHit);
  return unique[(index + 1) % unique.length] ?? null;
};
