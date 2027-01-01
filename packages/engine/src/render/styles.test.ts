import { describe, expect, test } from 'vitest';
import { completePose, STYLE_IDS, STYLE_NAMES, type StyleId } from '../format/index.js';
import { renderSvg } from './scene.js';
import { resolveStyle, STYLES } from './styles.js';

/** What a channel of a colour (0 to 255) gives as light. The curve of sRGB: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance */
const lightOf = (channel: number): number => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** How bright a colour is without its hue: all that is left of it on a grey printer. */
const luminance = (colour: string): number => {
  const [, red = '', green = '', blue = ''] = /^#(..)(..)(..)$/.exec(colour) ?? [];
  const [r, g, b] = [red, green, blue].map((hex) => lightOf(parseInt(hex, 16))) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** From 1, no difference, to 21, black on white. https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio */
const contrast = (a: string, b: string): number => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};

/** The least a line needs against its paper to be seen by everybody: https://www.w3.org/TR/WCAG22/#non-text-contrast */
const ON_PAPER = 3;

/** The least between the two sides of the body. Black against a dark grey that is still clearly a grey. */
const BETWEEN_SIDES = 2;

test('the measure is right at its two ends', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 10);
  expect(contrast('#6b6b6b', '#6b6b6b')).toBe(1);
});

test('there are five styles, and each has a name for people', () => {
  expect(STYLE_NAMES).toEqual({ stick: 'Hand-drawn', blueprint: 'Ruled', outline: 'Outline', solid: 'Solid', anatomy: 'Anatomy' });
  expect(STYLE_IDS.map((id) => STYLES[id].id)).toEqual(['stick', 'blueprint', 'outline', 'solid', 'anatomy']);
});

test.each(['ink', 'silhouette', 'toString'])('a style nobody knows is an error and never the default one: %s', (word) => {
  const style = word as StyleId;
  expect(() => resolveStyle(style)).toThrow(`Unknown style "${word}". Available: stick, blueprint, outline, solid, anatomy`);
  expect(() => renderSvg(completePose({ asanakit: 4, kind: 'pose', id: 't', name: 'T' }), { style })).toThrow('Unknown style');
});

test.each(STYLE_IDS)('the muscles of style %s, if they are shown, can be told from the ground they lie on', (id) => {
  const { background, figure, muscles } = STYLES[id];
  const ground = figure.body === 'solid' ? figure.strokeLeft : background;
  for (const tone of [muscles.engaged, muscles.stretched]) expect(contrast(tone, ground)).toBeGreaterThanOrEqual(ON_PAPER);
});

describe.each(STYLE_IDS)('the two sides of the body in style %s, printed in grey', (id) => {
  const { background, figure } = STYLES[id];

  test('both are dark enough for its paper', () => {
    expect(contrast(figure.stroke, background), 'right side').toBeGreaterThanOrEqual(ON_PAPER);
    expect(contrast(figure.strokeLeft, background), 'left side').toBeGreaterThanOrEqual(ON_PAPER);
  });

  test('they are clearly apart, and the left one is the lighter one', () => {
    expect(contrast(figure.stroke, figure.strokeLeft)).toBeGreaterThanOrEqual(BETWEEN_SIDES);
    expect(luminance(figure.strokeLeft)).toBeGreaterThan(luminance(figure.stroke));
  });
});

test('a working muscle is red and a stretched one is blue, as in an anatomy plate', () => {
  expect(STYLES.anatomy.muscles).toMatchObject({ engaged: '#d1495b', stretched: '#3d7ea6' });
});

test('the default figure keeps the black and the grey its owner approved', () => {
  expect(STYLES.stick.figure).toMatchObject({ stroke: '#111111', strokeLeft: '#6b6b6b' });
});
