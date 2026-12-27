import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { inflateSync } from 'node:zlib';
import { FONT, layoutSheet, parsePose, parseSheet, renderSheetPages, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { extractText, getDocumentProxy } from 'unpdf';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { type ReadFont, sheetToPdf, svgToPdf } from './index.js';

const { resolve } = createRequire(import.meta.url);

const readFont: ReadFont = (file) => readFile(resolve(`@franzenzenhofer/asanakit-engine/fonts/${file}`));

const page = (content: string, size = 'width="210mm" height="297mm" viewBox="0 0 210 297"'): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${size}>${content}</svg>`;

const line = (text: string, attributes = ''): string =>
  `<text x="105" y="20" font-family="${FONT.cssFamily}" font-size="6" ${attributes}>${text}</text>`;

const pdf = (...pages: string[]): Promise<Uint8Array<ArrayBuffer>> => svgToPdf(pages, { title: 'Morning', readFont });

/** pdf.js takes the bytes it is given away from their owner, so it gets a copy. */
const open = (bytes: Uint8Array): ReturnType<typeof getDocumentProxy> => getDocumentProxy(bytes.slice());

const textOf = async (bytes: Uint8Array): Promise<string> => (await extractText(await open(bytes), { mergePages: true })).text;

/** The parts of the file that are not compressed: what the objects say, without what they hold. */
const written = (bytes: Uint8Array): string => Buffer.from(bytes).toString('latin1');

/** What the first page is told to paint, in the language of PDF. */
const contentOf = (bytes: Uint8Array): string => {
  const file = Buffer.from(bytes);
  return inflateSync(file.subarray(file.indexOf('stream\n') + 'stream\n'.length)).toString('latin1');
};

/** Every element and every attribute that a page may have. */
const EVERYTHING = page(`
  <rect x="0" y="0" width="210" height="297" fill="#ffffff"/>
  ${line('Vīrabhadrāsana II', 'font-weight="700" fill="#111111"')}
  ${line('ā ī ū ṛ ṅ ñ ṭ ḍ ṇ ś ṣ ḥ ṃ', 'font-style="italic" text-anchor="middle"')}
  <g transform="translate(10 41.775999999999996)" data-cell="1">
    <svg viewBox="0 0 44.5 61.79" width="44.5" height="61.79" role="img" aria-label="Warrior II">
      <path d="M22.25,29.908C24,29 25,30 26,31Q27,32 28,33A2,3 0 0 1 30,35L40,60Z" fill="#6b6b6b" stroke="none" opacity="0.16"/>
      <path d="M1,1L3,9" fill="none" stroke="#c1121f" stroke-width="0.3" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="1" y1="2" x2="30" y2="2" stroke="#c12" stroke-width="0.25" stroke-dasharray="1.2 0.8"/>
      <circle cx="20" cy="20" r="4" fill="#ffffff" stroke="#111111"/>
    </svg>
  </g>`);

afterEach(() => vi.useRealTimers());

describe('the text', () => {
  test('is text: names in Sanskrit come out whole', async () => {
    const text = await textOf(await pdf(EVERYTHING));
    expect(text).toContain('Vīrabhadrāsana II');
    expect(text).toContain('ā ī ū ṛ ṅ ñ ṭ ḍ ṇ ś ṣ ḥ ṃ');
  });

  test('letters that the font draws as one sign come out as themselves', async () => {
    expect(await textOf(await pdf(page(line('Five fluffy waffles, AVATAR To'))))).toBe('Five fluffy waffles, AVATAR To');
  });

  test('a letter and its accent written apart come out as one letter', async () => {
    expect(await textOf(await pdf(page(line('Tāḍāsana'.normalize('NFD')))))).toBe('Tāḍāsana');
  });

  test('white space is what a browser shows of it', async () => {
    expect(await textOf(await pdf(page(line('  Breathe\n    in &amp; out '))))).toBe('Breathe in & out');
  });

  test('stands where its anchor says', async () => {
    const [start, middle, end] = await Promise.all(['start', 'middle', 'end'].map(async (anchor) => {
      const first = await (await open(await pdf(page(line('Tree', `text-anchor="${anchor}"`))))).getPage(1);
      const [item] = (await first.getTextContent()).items as { transform: number[]; width: number }[];
      return { x: item?.transform[4] ?? NaN, width: item?.width ?? NaN };
    }));
    const place = 105 * (72 / 25.4);
    expect(start?.x).toBeCloseTo(place, 2);
    expect(middle?.x).toBeCloseTo(place - (middle?.width ?? NaN) / 2, 2);
    expect(end?.x).toBeCloseTo(place - (end?.width ?? NaN), 2);
  });

  test('has the middle of its small letters at its place when the picture says so', async () => {
    const [foot, middle] = await Promise.all(['', 'dominant-baseline="middle"'].map(async (attribute) => {
      const first = await (await open(await pdf(page(line('Tree', attribute))))).getPage(1);
      const [item] = (await first.getTextContent()).items as { transform: number[] }[];
      return item?.transform[5] ?? NaN;
    }));
    // An x of Source Sans 3 is 0.486 of the size of the letters.
    expect((foot ?? NaN) - (middle ?? NaN)).toBeCloseTo((0.486 / 2) * 6 * (72 / 25.4), 2);
  });
});

describe('the font', () => {
  test('is in the file, and only the faces that are needed are asked for', async () => {
    const asked: string[] = [];
    const bytes = await svgToPdf([page(line('Tree') + line('Vṛkṣāsana', 'font-style="italic"') + line('Boat'))], {
      title: 'Two',
      readFont: (file) => {
        asked.push(file);
        return readFont(file);
      },
    });
    expect(asked).toEqual(['SourceSans3-Regular.ttf', 'SourceSans3-It.ttf']);
    expect(new Set(written(bytes).match(/\/FontName \/[\w+-]+/g))).toEqual(
      new Set([expect.stringMatching(/^\/FontName \/[A-Z]{6}\+SourceSans3-Regular$/), expect.stringMatching(/^\/FontName \/[A-Z]{6}\+SourceSans3-It$/)]),
    );
    expect(written(bytes).match(/\/FontFile2 /g)).toHaveLength(2);
    expect(written(bytes)).not.toContain('Helvetica');
  });

  test('a semibold text gets the semibold face, not the bold one', async () => {
    expect(written(await pdf(page(line('Tree', 'font-weight="600"'))))).toMatch(/\+SourceSans3-Semibold/);
  });

  test('characters that it lacks are one error that names them and the texts, the same as for a PNG', async () => {
    await expect(pdf(page(line('Tree 山 pose') + line('Boat') + line('木', 'font-weight="700"')))).rejects.toThrow(
      'The font Source Sans 3 has no character "山" (U+5C71), "木" (U+6728). Change the text: "Tree 山 pose", "木"',
    );
  });

  test.each([
    ['another font', () => readFont('SourceSans3-Bold.ttf'), 'What was read for SourceSans3-Regular.ttf is another font'],
    ['the page of an error', () => Promise.resolve(new TextEncoder().encode('<!doctype html><p>Not found')), 'What was read for SourceSans3-Regular.ttf is not a font'],
    ['nothing', () => Promise.reject(new Error('no network')), 'no network'],
  ])('%s in its place is an error', async (_, read, message) => {
    await expect(svgToPdf([page(line('Tree'))], { title: 'Tree', readFont: read })).rejects.toThrow(message);
  });

  test.each([
    ['font-family="Papyrus"', "The PDF has the font 'Source Sans 3', sans-serif and no other, but \"Tree\" asks for Papyrus"],
    [`font-family="${FONT.cssFamily}" font-weight="900"`, 'The font Source Sans 3 has no face of weight 900, normal, for "Tree"'],
  ])('a text with %s is an error', async (attributes, message) => {
    await expect(pdf(page(`<text x="1" y="9" font-size="6" ${attributes}>Tree</text>`))).rejects.toThrow(message);
  });
});

describe('the document', () => {
  test('has a page for every picture, as large as the picture says', async () => {
    const document = await open(await pdf(
      page(''),
      page('', 'width="215.9mm" height="279.4mm" viewBox="0 0 215.9 279.4"'),
      page('', 'width="600" height="800" viewBox="0 0 600 800"'),
      page('', 'width="960px" height="96px" viewBox="0 0 960 96"'),
    ));
    const sizes = await Promise.all([1, 2, 3, 4].map(async (number) => (await document.getPage(number)).view));
    expect(sizes).toEqual([[0, 0, 595.275591, 841.889764], [0, 0, 612, 792], [0, 0, 450, 600], [0, 0, 720, 72]]);
  });

  test('has its title and its language', async () => {
    const bytes = await svgToPdf([page('')], { title: 'Sūrya Namaskāra', readFont });
    const { info } = await (await open(bytes)).getMetadata() as { info: Record<string, unknown> };
    expect(info).toMatchObject({ Title: 'Sūrya Namaskāra', Language: 'en', Creator: 'asanakit' });
    expect(written(bytes)).toContain('/DisplayDocTitle true');
  });

  test('has the same bytes at every hour, and no date', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T10:00:00Z') });
    const today = await pdf(EVERYTHING);
    vi.setSystemTime(new Date('2060-01-01T00:00:00Z'));
    expect(Buffer.compare(await pdf(EVERYTHING), today)).toBe(0);
    expect(written(today)).not.toContain('Date');
  });

  test('has the same bytes on every machine and in every version of Node', async () => {
    const hash = createHash('sha256').update(await pdf(EVERYTHING)).digest('hex');
    expect(hash).toBe('54319aa11d4296edf925addf3296440983a408c1e257623611510bd4f66f8dcb');
  });

  test('needs a page', async () => {
    await expect(svgToPdf([], { title: 'Nothing', readFont })).rejects.toThrow('A PDF needs at least one page');
  });
});

describe('a shape', () => {
  test('of a colour has red, green and blue, and a grey one has only grey, for the black ink of a printer', async () => {
    const rect = (fill: string): string => page(`<rect width="1" height="1" fill="${fill}"/>`);
    expect(contentOf(await pdf(rect('#ff0033')))).toMatch(/^1 0 0\.2 rg$/m);
    expect(contentOf(await pdf(rect('#333')))).toMatch(/^0\.2 g$/m);
  });

  test('without fill and stroke paints nothing, nor does an empty text or an empty path', async () => {
    const nothing = '<rect width="1" height="1" fill="none"/><text x="1" y="1"> </text><path d=""/>';
    expect(Buffer.compare(await pdf(page(nothing)), await pdf(page('')))).toBe(0);
  });
});

describe('what a PDF cannot show is an error, never a gap', () => {
  test.each([
    ['<ellipse cx="1"/>', 'The PDF cannot show the element <ellipse>. It can show: svg, g, rect, circle, line, path, text'],
    ['<g><filter/></g>', 'The PDF cannot show the element <filter>'],
    ['<path d="M0,0" mask="url(#a)"/>', 'The PDF cannot show mask="url(#a)" of <path>. It can show: d, fill'],
    ['<g opacity="0.5"/>', 'The PDF cannot show opacity="0.5" of <g>. It can show: transform'],
    ['<g transform="rotate(4)"/>', 'The PDF cannot show transform="rotate(4)". It can show: translate(x y)'],
    ['<g>Tree</g>', 'The PDF cannot show the text "Tree" in <g>, only in <text>'],
    ['<text>Tree <tspan>pose</tspan></text>', 'The PDF cannot show the element <tspan>'],
    ['<path d="M0,0"><g/></path>', 'The PDF cannot show an element inside <path>'],
    ['<path d="M0,0 nonsense"/>', 'The PDF cannot read the path "M0,0 nonsense"'],
    ['<path d="M0 0 L10 10 L5"/>', 'The PDF cannot read the path "M0 0 L10 10 L5"'],
    ['<rect width="50%" height="1"/>', 'The PDF cannot show width="50%" of <rect>: it is not a number'],
    ['<rect width="1"/>', 'The PDF needs height of <rect>'],
    ['<rect width="1" height="1" fill="red"/>', 'The PDF cannot show the colour "red". Write it as #rrggbb'],
    ['<line stroke="#000" stroke-linecap="wide"/>', 'The PDF cannot show stroke-linecap="wide" of <line>. It can show: butt, round, square'],
    ['<circle r="1" stroke="#000" opacity="0.5"/>', 'The PDF cannot show opacity of a <circle> with both fill and stroke'],
    ['<svg width="1" height="1"/>', 'The PDF needs the viewBox of an <svg> as four numbers, not ""'],
  ])('%s', async (content, message) => {
    await expect(pdf(page(content))).rejects.toThrow(message);
  });

  test.each([
    ['<html/>', 'A page of a PDF is made of an <svg>, not of <html>'],
    ['<svg width="10cm" height="1mm" viewBox="0 0 1 1"/>', 'The PDF needs the width of a page in mm or px, not "10cm"'],
    ['<svg height="1mm" viewBox="0 0 1 1"/>', 'The PDF needs the width of a page in mm or px, not ""'],
  ])('a page that is %s', async (svg, message) => {
    await expect(pdf(svg)).rejects.toThrow(message);
  });
});

test('sheetToPdf puts the printed pages of a sheet into one file, with the name of the sheet', async () => {
  const pose = parsePose('asanakit: 3\nkind: pose\nid: tree\nname: Tree Pose\nsanskrit: Vṛkṣāsana\n', 'tree.pose.yaml');
  const sheet = {
    id: 'morning', name: 'Morning', poses: [pose], sections: [{ name: 'Standing', repeat: 1, steps: [{ pose: 'tree', side: 'none' }] }],
    print: { paper: 'letter', orientation: 'portrait', columns: 2, style: 'stick', show: { sanskrit: true, numbers: true, breath: true, count: true, side: true, notes: true, cues: false } },
  } as unknown as SheetSpec;
  const { pdf: bytes, problems } = await sheetToPdf(sheet, { readFont });
  expect(problems).toEqual([]);
  const pages = renderSheetPages(layoutSheet(sheet));
  expect(Buffer.compare(bytes, await svgToPdf(pages, { title: 'Morning', readFont }))).toBe(0);
  expect(await textOf(bytes)).toContain('Vṛkṣāsana');
});

test('sheetToPdf says when a sheet needs more pages than it asks for, and has all of them', async () => {
  const sections = Array.from({ length: 10 }, (_, index) => `{ name: Part ${index}, steps: [{ pose: tree }] }`).join(', ');
  const sheet = parseSheet(`{ asanakit: 3, kind: sheet, id: long, name: Long, print: { columns: { pages: 1 } }, sections: [${sections}], poses: [{ id: tree, name: Tree }] }`);
  const { pdf: bytes, problems } = await sheetToPdf(sheet, { readFont });
  expect(problems).toMatchObject([{ code: 'too-many-pages', wanted: 1, needed: 2 }]);
  expect((await open(bytes)).numPages).toBe(2);
});
