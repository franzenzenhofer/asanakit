import { describe, expect, test } from 'vitest';
import { isColor, renderPng } from './raster.js';
import { FONT, parsePose, renderSvg } from '@franzenzenhofer/asanakit-engine';

const POSE = parsePose('asanakit: 4\nkind: pose\nid: t\nname: Tadasana\nsanskrit: Tāḍāsana\n', 't.pose.yaml');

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

  test.each([
    [{ width: 4_294_967_296 }, '4294967296 x 5726623061'], [{ width: 4_294_967_295 }, '4294967295 x 5726623060'], [{ width: 13_694 }, '13694 x 18259'], [{ scale: 1e9 }, '300000000000 x 400000000000'],
    [{ scale: 0.0001 }, '0 x 0'], [{ width: NaN }, 'NaN x NaN'],
  ])('refuses a picture that cannot be made, and says how large it would be: %j', (options, size) => {
    expect(() => renderPng(renderSvg(POSE, { width: 300, height: 400 }), options)).toThrow(`A PNG has from 1 to 250 million pixels, and this one would be ${size}. Ask for another width.`);
  });

  test('refuses a width that leaves no height', () => {
    expect(() => renderPng(renderSvg(POSE, { width: 1000, height: 10 }), { width: 10 })).toThrow('this one would be 10 x 0');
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

describe('a character that the bundled font lacks', () => {
  const drawing = (inside: string): string => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="60">${inside}</svg>`;

  test('is an error that names all of them, in the words of the PDF: there would only be a gap', () => {
    const svg = drawing('<text y="40">漢 pose</text><g><text y="50">Tree <tspan>&#x5B57;</tspan></text></g><text>漢 pose</text>');
    expect(() => renderPng(svg)).toThrow('The font Source Sans 3 has no character "漢" (U+6F22), "字" (U+5B57). Change the text: "漢 pose", "Tree 字"');
  });

  test('does no harm where nothing is drawn: in the title for a screen reader, in a comment, in an attribute', () => {
    expect(() => renderPng(drawing('<title>漢</title><desc>字</desc><!-- 漢 --><g id="漢"><text y="40">Tree</text></g>'))).not.toThrow();
  });

  test('is none where a letter and its accent are written apart, or where the text has lines', () => {
    const png = (text: string): Buffer => renderPng(drawing(`<text y="40">${text}</text>`));
    expect(png('Vṛkṣāsana'.normalize('NFD')).equals(png('Vṛkṣāsana'.normalize('NFC')))).toBe(true);
    expect(() => png('Tree\n\tpose')).not.toThrow();
  });
});

describe('a colour', () => {
  test.each(['white', 'RED', 'black', 'none', 'transparent', '#fff', '#fafafa', '#11223380', '#0000', 'rgba(1, 2, 3, 0)', 'currentColor', 'rgb(1, 2, 3)', 'hsl(10, 50%, 50%)'])('%s is one', (text) => {
    expect(isColor(text)).toBe(true);
  });

  test.each(['nonsense', '#ff', 'fafafa', '', 'blue"', 'inherit', '<b>', 'url(#missing)', 'url(#missing) red', 'url(#missing) none', 'context-fill'])('"%s" is none', (text) => {
    expect(isColor(text)).toBe(false);
  });
});
