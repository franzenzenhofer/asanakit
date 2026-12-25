import { describe, expect, test } from 'vitest';
import { parsePose } from '../format/index.js';
import { renderSvg } from './index.js';

/** The path of the one annotation of a pose whose body stands still. */
const annotationPath = (lines: readonly string[]): string => {
  const annotation = lines.map((line, i) => `${i === 0 ? '  - ' : '    '}${line}\n`).join('');
  const svg = renderSvg(parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nannotations:\n${annotation}`, 't.pose.yaml'));
  const d = /<g data-annotation="\w+"[^>]*>\s*<path d="([^"]+)"/.exec(svg)?.[1];
  if (d === undefined) throw new Error('no annotation path was drawn');
  return d;
};

// No bundled pose has annotations, so no golden picture holds these bytes.
describe('annotation paths', () => {
  test('an arrow is one quadratic curve', () => {
    const d = annotationPath(['type: arrow', 'from: [0, 0]', 'to: [0.5, 1]', 'curve: 0.2']);
    expect(d).toBe('M199.463,691.73Q241.769,341.075,496.909,96.838');
  });

  test('an angle is an arc of 24 straight steps', () => {
    const d = annotationPath(['type: angle', 'at: elbowL', 'from: shoulderL', 'to: hipJointL']);
    expect(d).toBe('M359.489,283.764L355.04,284.042L350.659,284.873L346.417,286.243L342.378,288.132L338.607,290.51L335.161,293.339L332.095,296.575L329.456,300.169L327.286,304.063L325.618,308.198L324.479,312.508L323.885,316.927L323.848,321.385L324.366,325.813L325.432,330.142L327.03,334.304L329.134,338.235L331.712,341.872L334.723,345.16L338.12,348.047L341.851,350.488L345.857,352.445L350.076,353.887L354.441,354.792');
  });
});
