import { describe, expect, test } from 'vitest';
import { parsePose } from '../format/index.js';
import { renderSvg } from './index.js';

/** The path of the one annotation of a pose whose body stands still. */
const annotationPath = (lines: readonly string[]): string => {
  const annotation = lines.map((line, i) => `${i === 0 ? '  - ' : '    '}${line}\n`).join('');
  const svg = renderSvg(parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\nannotations:\n${annotation}`, 't.pose.yaml'));
  const d = /<g data-annotation="\w+"[^>]*>\s*<path d="([^"]+)"/.exec(svg)?.[1];
  if (d === undefined) throw new Error('no annotation path was drawn');
  return d;
};

// No bundled pose has annotations, so no golden picture holds these bytes.
describe('annotation paths', () => {
  test('an arrow is one quadratic curve', () => {
    const d = annotationPath(['type: arrow', 'from: toeL', 'to: headTop', 'curve: 0.2']);
    expect(d).toBe('M336.586,691.73Q199.548,407.446,300,108.27');
  });

  test('an angle is an arc of 24 straight steps', () => {
    const d = annotationPath(['type: angle', 'at: elbowL', 'from: shoulderL', 'to: hipJointL']);
    expect(d).toBe('M359.489,283.764L355.349,284.004L351.265,284.724L347.291,285.912L343.483,287.554L339.89,289.626L336.562,292.101L333.544,294.945L330.876,298.12L328.594,301.583L326.729,305.287L325.306,309.183L324.345,313.217L323.859,317.336L323.853,321.483L324.329,325.603L325.279,329.64L326.691,333.539L328.546,337.249L330.819,340.718L333.478,343.9L336.489,346.752L339.81,349.236L343.397,351.317L347.202,352.969');
  });
});
