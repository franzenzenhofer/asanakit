import { describe, expect, test } from 'vitest';
import { parsePose } from '../format/index.js';
import { renderSvg } from './index.js';
import { STYLES } from './styles.js';
import { num, numText } from './svg.js';

const pose = (body: string) => parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\n${body}`, 't.pose.yaml');

const PLAIN = pose('');

describe('renderSvg', () => {
  test('produces a standalone SVG document', () => {
    const svg = renderSvg(PLAIN);
    expect(svg).toMatch(/^<svg /);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('viewBox="0 0');
    expect(svg.trimEnd()).toMatch(/<\/svg>$/);
  });

  test('is deterministic: the same pose renders byte-identical SVG', () => {
    expect(renderSvg(PLAIN)).toBe(renderSvg(PLAIN));
  });

  test('honours the requested canvas size', () => {
    const svg = renderSvg(PLAIN, { width: 800, height: 600 });
    expect(svg).toContain('width="800"');
    expect(svg).toContain('height="600"');
  });

  test('has the middle of the figure in the middle of the picture, or what the stand says', () => {
    const wall = pose('props:\n  - { type: wall, at: [1, 0], yaw: -90 }');
    const spineAt = (stand: { middle?: number }): number =>
      Number(/data-bone="spine"[^>]* d="M(-?[\d.]+)/.exec(renderSvg(wall, { width: 800, height: 600, stand: { scale: 100, floor: 500, ...stand } }))?.[1]);
    expect(spineAt({})).toBeLessThan(380);
    expect(Math.abs(spineAt({ middle: 0 }) - 400)).toBeLessThan(5);
    expect(spineAt({ middle: 0 }) - spineAt({ middle: 1 })).toBeCloseTo(100, 2);
  });

  test('escapes text so a pose name cannot inject markup', () => {
    const nasty = parsePose('asanakit: 3\nkind: pose\nid: t\nname: "</svg><script>x</script>"\n', 't.yaml');
    const svg = renderSvg(nasty, { title: true });
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;/svg&gt;');
  });

  test('draws one path or line per limb in stick style', () => {
    const svg = renderSvg(PLAIN, { style: 'stick' });
    expect(svg).toContain('data-bone="thighL"');
    expect(svg).toContain('data-bone="forearmR"');
    expect(svg).toContain('data-part="head"');
  });

  test('every named style renders without throwing', () => {
    for (const name of Object.keys(STYLES)) {
      expect(renderSvg(PLAIN, { style: name as keyof typeof STYLES })).toContain('</svg>');
    }
  });

  test('the anatomy style shows the engaged and the stretched muscles of the pose', () => {
    const p = pose('muscles:\n  engaged: [quadriceps]\n  stretched: [hamstrings]\n');
    expect(renderSvg(p, { style: 'anatomy', camera: 'front' })).toContain('data-muscle="quadriceps" data-muscle-state="engaged"');
    expect(renderSvg(p, { style: 'anatomy', camera: 'back' })).toContain('data-muscle="hamstrings" data-muscle-state="stretched"');
  });
});

/** The path of the one prop, drawn with a ruled style so that it holds bare geometry. */
const propPath = (prop: string): string => {
  const type = /^type: (\w+)/.exec(prop)?.[1];
  const svg = renderSvg(pose(`props:\n  - ${prop}\n`), { style: 'blueprint' });
  const path = new RegExp(`data-prop="${type}" d="([^"]+)"`).exec(svg)?.[1];
  if (path === undefined) throw new Error(`no ${type} was drawn`);
  return path;
};

describe('renderSvg - props and annotations', () => {
  test('renders a mat under the figure', () => {
    const svg = renderSvg(pose('props:\n  - type: mat\n'));
    expect(svg).toContain('data-prop="mat"');
  });

  test('draws the ground line at its height', () => {
    expect(propPath('type: ground\n    y: 0.2')).not.toBe(propPath('type: ground\n    y: 0'));
  });

  test('draws a block at its anchor, turned by its rotation', () => {
    const upright = propPath('type: block\n    at: wristL');
    expect(propPath('type: block\n    at: wristR')).not.toBe(upright);
    expect(propPath('type: block\n    at: wristL\n    rotation: 90')).not.toBe(upright);
  });

  test('a strap hangs between its anchors by its sag', () => {
    const strap = 'type: strap\n    from: wristL\n    to: wristR';
    expect(propPath(`${strap}\n    sag: 0.2`)).not.toBe(propPath(`${strap}\n    sag: 0`));
  });

  test('labels an angle annotation with the measured degrees when no label is given', () => {
    const svg = renderSvg(pose('annotations:\n  - type: angle\n    at: kneeL\n    from: hipJointL\n    to: ankleL\n'));
    expect(svg).toContain('data-annotation="angle"');
    // A straight leg in the rest pose measures 180 degrees.
    expect(svg).toContain('180°');
  });

  test('renders alignment lines, plumb lines, arrows and labels', () => {
    const svg = renderSvg(
      pose(
        [
          'annotations:',
          '  - type: line',
          '    from: wristL',
          '    to: wristR',
          '  - type: plumb',
          '    at: shoulderL',
          '  - type: arrow',
          '    from: hipCenter',
          '    to: headTop',
          '  - type: label',
          '    at: kneeL',
          '    text: knee over ankle',
        ].join('\n'),
      ),
    );
    expect(svg).toContain('data-annotation="line"');
    expect(svg).toContain('data-annotation="plumb"');
    expect(svg).toContain('data-annotation="arrow"');
    expect(svg).toContain('knee over ankle');
  });
});

describe('renderSvg - framing', () => {
  /** Every point a path goes through or is pulled towards: the ink lies between them. */
  const pointsOf = (svg: string): (readonly [number, number])[] =>
    [...svg.matchAll(/ d="([^"]+)"/g)].flatMap(([, d = '']) =>
      [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const));

  test.each([[400, 400], [200, 800], [800, 200]])('fits a wide pose inside %i x %i without clipping', (width, height) => {
    const wide = pose('figure:\n  joints:\n    upperArmL: { abduct: 90 }\n    upperArmR: { abduct: 90 }\n');
    const points = pointsOf(renderSvg(wide, { width, height, camera: 'front', styleOverride: { padding: 0 } }));
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    const across = Math.max(...xs) - Math.min(...xs);
    // The arms are held out, so the figure is about as wide as it is high, and nothing is measured that is not there.
    expect(across).toBeGreaterThan(0.8 * Math.min(width, height));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(width);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(height);
  });
});

test('a coordinate exactly between two printed values prints the same from either side', () => {
  const edge = 300.0625;
  const lastBit = 2 ** -44;
  expect(num(edge - lastBit)).toBe(num(edge));
  expect(num(edge + lastBit)).toBe(num(edge));
  expect(num(-edge + lastBit)).toBe(num(-edge));
});

test('the short way of rounding prints what the exact one does', () => {
  for (let i = -3000; i < 3000; i += 1) {
    const value = i * 0.123457 + i / 7;
    const exact = Number((Math.round(value * 1e6) / 1e6).toFixed(3));
    expect(num(value)).toBe(exact === 0 ? 0 : exact);
    expect(numText(value)).toBe(String(num(value)));
  }
});
