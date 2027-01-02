/** Every bundled sheet in every style, and every bundled pose with all its marks: the PDF has what the SVG has. */
import { bundledLibrary, readFontFile } from '@franzenzenhofer/asanakit';
import {
  CAMERA_PRESET_IDS, layoutSheet, type PaperId, PAPERS, parsePose, renderSheetPages, renderSvg, resolveSheet, type SheetSpec, STYLE_IDS, type StyleId,
} from '@franzenzenhofer/asanakit-engine';
import { sheetToPdf, svgToPdf } from '@franzenzenhofer/asanakit-pdf';
import { getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import { describe, expect, test } from 'vitest';
import { breathe } from '../render/breathe.js';
import { asanasFor } from '../sample.js';

// The longest one draws 89 steps in the style anatomy twice, 6.4 MB of SVG, and reads all of it back: 7 seconds alone, four times that beside the other tests.
const library = bundledLibrary();
const poses = asanasFor(import.meta.url);
const { OPS } = await getResolvedPDFJS();

const printed = async (id: string, print: { style?: StyleId; paper?: PaperId } = {}): Promise<SheetSpec> => {
  const authored = library.sheets.get(id);
  if (authored === undefined) throw new Error(`no sheet ${id}`);
  const { sheet } = await resolveSheet(authored, library);
  return { ...sheet, print: { ...sheet.print, ...print, show: { ...sheet.print.show, cues: true } } };
};

const pdfOf = async (sheet: SheetSpec): Promise<Uint8Array> => (await sheetToPdf(sheet, { readFont: readFontFile })).pdf;

/** What a page paints, in its order: how each shape is painted, and the lines of text. */
interface Painted {
  readonly shapes: readonly string[];
  readonly texts: readonly string[];
}

const paintOf = ({ fill = '#000000', stroke = 'none' }: Record<string, string>): string => {
  if (fill === 'none') return stroke === 'none' ? 'nothing' : 'stroke';
  return stroke === 'none' ? 'fill' : 'fill and stroke';
};

/** The no-break space is the same glyph as the space, so a PDF knows one of them only, and a search finds it. */
const unescaped = (text: string): string =>
  text.replaceAll('\u00a0', ' ').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

/** Read from the SVG without the reader of the package, which could be blind to the same things. */
const paintedInSvg = (svg: string): Painted => {
  const shapes = [...svg.matchAll(/<(path|rect|line|circle)\b([^>]*)>/g)].flatMap(([, name, written = '']) => {
    const attributes = Object.fromEntries([...written.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key = '', value = '']) => [key, value]));
    const paint = paintOf(name === 'line' ? { ...attributes, fill: 'none' } : attributes);
    return paint === 'nothing' || attributes['d'] === '' ? [] : [paint];
  });
  return { shapes, texts: [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(([, text = '']) => unescaped(text)) };
};

const PAINT_NAMES = new Map([[OPS.fill, 'fill'], [OPS.stroke, 'stroke'], [OPS.fillStroke, 'fill and stroke']]);

interface Glyph {
  readonly unicode: string;
}

const textOf = (glyphs: readonly (Glyph | number)[]): string =>
  glyphs.map((glyph) => (typeof glyph === 'number' ? '' : glyph.unicode)).join('');

/** pdf.js puts the way a path is painted into the first argument of the path. */
const paintedInPdf = async (bytes: Uint8Array): Promise<Painted[]> => {
  const document = await getDocumentProxy(bytes.slice());
  return Promise.all(Array.from({ length: document.numPages }, async (_, i) => {
    const { fnArray, argsArray } = await (await document.getPage(i + 1)).getOperatorList();
    const args = argsArray as readonly (readonly unknown[] | null)[];
    return {
      shapes: fnArray.flatMap((name, at) => (name === OPS.constructPath ? PAINT_NAMES.get(args[at]?.[0] as number) ?? [] : [])),
      texts: fnArray.flatMap((name, at) => (name === OPS.showText ? textOf(args[at]?.[0] as Glyph[]) : [])),
    };
  }));
};

describe.each([...library.sheets.keys()])('%s', (id) => {
  test.each(STYLE_IDS)('in the style %s has every shape and every text of its pages, in their order', async (style) => {
    const sheet = await printed(id, { style });
    const inPdf = await paintedInPdf(await pdfOf(sheet));
    await breathe();
    expect(inPdf).toEqual(renderSheetPages(layoutSheet(sheet)).map(paintedInSvg));
  });

  test.each(['a4', 'letter'] as const)('on %s has pages of exactly that size', async (paper) => {
    const document = await getDocumentProxy(await pdfOf(await printed(id, { paper })));
    const { view } = await document.getPage(document.numPages);
    const { widthMm, heightMm } = PAPERS[paper];
    expect(view.map((points) => (points / 72) * 25.4)).toEqual([0, 0, expect.closeTo(widthMm, 5), expect.closeTo(heightMm, 5)]);
  });
});

test('long names in Sanskrit are found whole in the text of the Primary Series', async () => {
  const pages = await paintedInPdf(await pdfOf(await printed('ashtanga-primary')));
  const text = pages.flatMap(({ texts }) => texts).join('\n');
  expect(text).toContain('Vīrabhadrāsana');
  expect(text).toContain('Paścimottānāsana');
});

/** A single picture has marks that no sheet prints: titles, cues, gaze, breath, dots and annotations. */
test.each(STYLE_IDS)('every bundled pose in the style %s with all its marks, from several sides', async (style) => {
  const svgs: string[] = [];
  for (const pose of poses) {
    const camera = CAMERA_PRESET_IDS[svgs.length % CAMERA_PRESET_IDS.length] ?? 'front';
    svgs.push(renderSvg(pose, { style, title: true, caption: true, gaze: true, breath: true, camera, styleOverride: { figure: { joints: 'dots' } } }));
    await breathe();
  }
  const inPdf = await paintedInPdf(await svgToPdf(svgs, { title: 'All', readFont: readFontFile }));
  expect(inPdf).toEqual(svgs.map(paintedInSvg));
});

test('a pose with every kind of annotation, which no bundled pose has', async () => {
  const pose = parsePose(`asanakit: 4
kind: pose
id: marked
name: Marked
annotations:
  - { type: angle, at: kneeL, from: hipJointL, to: ankleL, label: Knee }
  - { type: line, from: shoulderL, to: hipJointL, label: Side }
  - { type: plumb, at: headCenter }
  - { type: arrow, from: wristR, to: headCenter, curve: 0.1, label: Lift }
  - { type: label, at: wristL, text: Long }
  - { type: point, at: hipJointR, label: Hip }
`, 'marked.pose.yaml');
  const svg = renderSvg(pose);
  const [inPdf] = await paintedInPdf(await svgToPdf([svg], { title: 'Marked', readFont: readFontFile }));
  expect(inPdf).toEqual(paintedInSvg(svg));
  expect(inPdf?.texts).toEqual(expect.arrayContaining(['Knee', 'Side', 'Lift', 'Long', 'Hip']));
});
