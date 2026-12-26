/**
 * One printed sheet per style, with the same twelve asanas in cells of 45 mm: the size at which a style has to be read.
 * `look.ts` draws them for the eye, and `tests/render/style-print.test.ts` measures them.
 */
import { completeSheet, layoutSheet, type Library, type SheetLayout, STYLE_NAMES, type StyleId } from '@franzenzenhofer/asanakit-engine';

/** Standing, seated, twisted, bent back, lying, inverted and balanced on the hands. */
export const STYLE_SAMPLES = [
  'tadasana', 'virabhadrasana-b', 'utthita-trikonasana', 'vrksasana',
  'adho-mukha-svanasana', 'paschimottanasana', 'padmasana', 'ardha-matsyendrasana',
  'urdhva-dhanurasana', 'savasana', 'sirsasana', 'bakasana',
] as const;

export const styleSheet = ({ poses }: Library, style: StyleId): SheetLayout => {
  const samples = STYLE_SAMPLES.map((id) => {
    const pose = poses.get(id);
    if (pose === undefined) throw new Error(`No pose "${id}" in the bundled library`);
    return pose;
  });
  return layoutSheet(completeSheet({
    asanakit: 3, kind: 'sheet', id: `style-${style}`, name: STYLE_NAMES[style],
    print: { style, columns: 4, show: { breath: false, sanskrit: false } },
    poses: samples,
    sections: [{ name: '', steps: samples.map(({ id }) => ({ pose: id })) }],
  }));
};
