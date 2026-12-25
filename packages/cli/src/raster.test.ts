import { describe, expect, test } from 'vitest';
import { optimizeSvg, renderPng } from './raster.js';
import { FONT, parsePose, renderSvg } from '@franzenzenhofer/asanakit-engine';

const POSE = parsePose('asanakit: 3\nkind: pose\nid: t\nname: Tadasana\nsanskrit: Tāḍāsana\n', 't.pose.yaml');

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

describe('renderPng', () => {
  test('rasterises an SVG to a real PNG buffer', () => {
    const png = renderPng(renderSvg(POSE, { width: 300, height: 400 }));
    expect(png.subarray(0, 4)).toEqual(PNG_MAGIC);
    expect(png.byteLength).toBeGreaterThan(500);
  });

  test('renders at a requested pixel width, independent of the SVG canvas', () => {
    const png = renderPng(renderSvg(POSE, { width: 300, height: 400 }), { width: 900 });
    // PNG width is a big-endian uint32 at byte offset 16.
    expect(png.readUInt32BE(16)).toBe(900);
  });

  test('is deterministic: the same SVG rasterises to the same bytes', () => {
    const svg = renderSvg(POSE, { width: 200, height: 200 });
    expect(renderPng(svg).equals(renderPng(svg))).toBe(true);
  });
});

describe('the text in a PNG', () => {
  const draw = (attributes: string, text: string): Buffer =>
    renderPng(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="60">' +
        `<text x="5" y="40" font-size="30" ${attributes}>${text}</text></svg>`,
    );
  const inFont = (attributes: string): Buffer => draw(`font-family="${FONT.cssFamily}" ${attributes}`, 'Vīrāsana');

  test('is drawn, and every bundled face looks different', () => {
    const faces = FONT.faces.map(({ weight, style }) => inFont(`font-weight="${weight}" font-style="${style}"`));
    const different = new Set([draw('', ''), ...faces].map((png) => png.toString('base64')));
    expect(different.size).toBe(FONT.faces.length + 1);
  });

  test.each(['Helvetica', 'Arial', 'DejaVu Sans', 'Times New Roman', 'serif', 'monospace'])(
    'never comes from the machine: %s is drawn in the bundled font',
    (family) => {
      expect(draw(`font-family="${family}"`, 'Vīrāsana').equals(inFont(''))).toBe(true);
    },
  );
});

describe('optimizeSvg', () => {
  test('shrinks the document but keeps it a valid SVG', () => {
    const svg = renderSvg(POSE, { width: 600, height: 800, style: 'anatomy' });
    const optimized = optimizeSvg(svg);
    expect(optimized.length).toBeLessThan(svg.length);
    expect(optimized).toContain('<svg');
    expect(optimized).toContain('</svg>');
  });

  test('keeps the data attributes that make the output machine-readable', () => {
    const optimized = optimizeSvg(renderSvg(POSE, { style: 'anatomy' }));
    expect(optimized).toContain('data-bone="thighL"');
    expect(optimized).toContain('data-muscle="quadriceps"');
    expect(optimized).toContain('data-pose="t"');
  });

  test('still rasterises after optimisation', () => {
    const png = renderPng(optimizeSvg(renderSvg(POSE)));
    expect(png.subarray(0, 4)).toEqual(PNG_MAGIC);
  });
});
