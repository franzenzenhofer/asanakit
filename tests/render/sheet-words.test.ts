/** The teacher's words on paper: read back from the printed pages. Nothing is cut off, and nothing leaves its place. */
import { describe, expect, test } from 'vitest';
import {
  completeSheet, layoutSheet, ORIENTATIONS, PAPER_IDS, type PlacedPose, type PoseSpec, projectLandmarks, renderSheetPages, type SheetLayout,
  type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { cellIn, layerIn, lettersIn, lettersOf, linesIn, type PrintedLine } from './printed-words.js';

/** In mm: the smallest print on a page. */
const SMALLEST = 2.8;
const ROUNDING = 2e-3;

const NOTE = 'Oberschenkelmuskulatur anspannen, Schulterblätter sinken lassen, den Scheitel zur Decke ziehen und ruhig weiteratmen: 5.';
const LABEL = 'Krieger zwei mit Handgelenksentlastung und gekürztem Schritt';
const SECTION = 'Stehende Haltungen, die die Hüften öffnen und die Beinrückseiten verlängern, für die zweite Hälfte!!';
const TITLE = 'Schulterblattstabilisierungsübungen für die Rückenschule am Dienstagabend, zweite Gruppe';
const DESCRIPTION = 'Eine ruhige Stunde für Menschen mit steifen Hüften und empfindlichen Handgelenken. Lendenwirbelsäulenentlastung '
  + 'zuerst, danach die stehenden Haltungen, am Ende eine lange Schlussentspannung. Bitte zwei Blöcke und eine Decke mitbringen.';
const FOOTER = 'Yogaschule Donauufer, Kursunterlage zum Mitnehmen. Fragen bitte vor der Stunde stellen, Verletzungen immer ansagen. '
  + 'Weitergeben erlaubt, solange der Name der Schule darauf steht.';

const library = bundledLibrary();

const poseOf = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`missing ${id}`);
  return pose;
};

const POSES = ['tadasana', 'virabhadrasana-b'].map(poseOf);

type Sections = NonNullable<SheetSpecInput['sections']>;
type Step = Sections[number]['steps'][number];
type Print = NonNullable<SheetSpecInput['print']>;

const layoutOf = (sections: Sections, over: Partial<SheetSpecInput> = {}): SheetLayout =>
  layoutSheet(completeSheet({ asanakit: 3, kind: 'sheet', id: 'words', name: 'Words', ...over, sections, poses: POSES }));

/** A sheet of these steps alone. */
const layoutSteps = (steps: readonly Step[], print: Print = {}): SheetLayout => layoutOf([{ name: '', steps: [...steps] }], { print });

const placedOn = (layout: SheetLayout): PlacedPose[] =>
  layout.pages.flatMap((page) => page.cells.filter((cell) => cell.kind === 'pose'));

const wordsOf = (step: Step, show: Print['show'] = {}): string =>
  layerIn(cellIn(renderSheetPages(layoutSteps([step], { show })), 1), 'words').map(({ text }) => text).join(' ').replace(/\s+/g, ' ');

const LAYOUTS = PAPER_IDS.flatMap((paper) =>
  ORIENTATIONS.flatMap((orientation) => [1, 2, 3, 4, 5, 6, 7, 8].map((columns) => ({ paper, orientation, columns }))));

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const outside = (lines: readonly PrintedLine[], { x, y, width, height }: Box): PrintedLine[] =>
  lines.filter(({ left, right, top, bottom }) =>
    left < x - ROUNDING || right > x + width + ROUNDING || top < y - ROUNDING || bottom > y + height + ROUNDING);

/** From the highest to the lowest joint of a figure, on its page. */
const bodyOf = ({ step, skeleton, stand, width, height, y }: PlacedPose): readonly [top: number, bottom: number] => {
  const joints = Object.values(projectLandmarks(step.pose, { skeleton, stand, width, height })).map((joint) => y + joint.y);
  return [Math.min(...joints), Math.max(...joints)];
};

/** Lines that lie on the line before them. The letters of two lines may touch, their middles may not come near. */
const crowded = (lines: readonly PrintedLine[]): PrintedLine[] =>
  lines.filter((line, i) => i > 0 && line.bottom - (lines[i - 1]?.bottom ?? 0) < line.size);

describe('the words of a step', () => {
  const LONG: Step = { pose: 'virabhadrasana-b', side: 'both', seconds: 90, breath: 'exhale', label: LABEL, note: NOTE };

  test('are as long as this test says', () => {
    expect([NOTE.length, LABEL.length, SECTION.length]).toEqual([120, 60, 100]);
  });

  test.each(LAYOUTS)('$paper $orientation with $columns per row: the long note and label are complete, inside their cell', (format) => {
    const layout = layoutSteps([{ pose: 'tadasana' }, LONG, { pose: 'tadasana', note: 'kurz' }], { ...format, show: { cues: true } });
    const pages = renderSheetPages(layout);
    for (const cell of placedOn(layout)) {
      const drawn = cellIn(pages, cell.index);
      const names = layerIn(drawn, 'names', [cell.x, cell.y]);
      const words = layerIn(drawn, 'words', [cell.x, cell.y]);
      const { label, note = '', pose } = cell.step;
      expect(lettersIn(names)).toBe(lettersOf(label + (pose.sanskrit ?? '')));
      expect(lettersIn(words).endsWith(lettersOf(pose.cues.join('') + note))).toBe(true);

      expect(outside([...names, ...words], cell)).toEqual([]);
      expect([...crowded(names), ...crowded(words)]).toEqual([]);
      const [top, bottom] = bodyOf(cell);
      expect(Math.max(...names.map((line) => line.bottom))).toBeLessThan(top);
      expect(Math.min(...words.map((line) => line.top))).toBeGreaterThan(bottom);
    }
  });

  test('make their row higher, and no other row and no figure smaller', () => {
    const steps = Array.from({ length: 8 }, (): Step => ({ pose: 'tadasana' }));
    const plain = placedOn(layoutSteps(steps));
    const noted = placedOn(layoutSteps(steps.with(1, { pose: 'tadasana', note: NOTE })));
    expect(noted[0]?.height).toBeGreaterThan((plain[0]?.height ?? NaN) + 20);
    expect(noted[4]?.height).toBeCloseTo(plain[4]?.height ?? NaN, 9);
    expect(noted.map(({ stand }) => stand.scale)).toEqual(plain.map(({ stand }) => stand.scale));
  });

  test('a long label makes the names of the whole sheet smaller, its own row higher, and no figure smaller', () => {
    const steps = Array.from({ length: 8 }, (): Step => ({ pose: 'tadasana' }));
    const plain = placedOn(layoutSteps(steps));
    const labelled = placedOn(layoutSteps(steps.with(1, { pose: 'tadasana', label: LABEL })));
    const sizeOf = (cell: PlacedPose | undefined): number => cell?.names[0]?.block.size ?? NaN;
    expect(new Set(labelled.map(sizeOf)).size).toBe(1);
    expect(sizeOf(labelled[4])).toBeLessThan(sizeOf(plain[4]));
    expect(labelled[0]?.height).toBeGreaterThan(labelled[4]?.height ?? NaN);
    expect(labelled.map(({ stand }) => stand.scale)).toEqual(plain.map(({ stand }) => stand.scale));
  });

  test('get smaller than the smallest print only when they would fill the page, and stay complete', () => {
    const words = Array.from({ length: 700 }, (_, i) => `word${i}`).join(' ');
    const layout = layoutSteps([{ pose: 'tadasana', note: words }], { columns: 8, orientation: 'landscape', paper: 'letter' });
    const [cell] = placedOn(layout);
    const lines = layerIn(cellIn(renderSheetPages(layout), 1), 'words', [cell?.x ?? NaN, cell?.y ?? NaN]);
    expect(lettersIn(lines)).toBe(lettersOf(words));
    expect(outside(lines, cell as PlacedPose)).toEqual([]);
    expect((cell?.y ?? NaN) + (cell?.height ?? NaN)).toBeLessThanOrEqual(layout.paper.heightMm - layout.margin - layout.footerBand + ROUNDING);
  });
});

describe('a sheet on which everything is far too long', () => {
  const FLOOD = Array.from({ length: 500 }, (_, i) => `word${i}`).join(' ');
  const FORMATS = LAYOUTS.filter(({ columns }) => [1, 2, 4, 8].includes(columns));

  test.each(FORMATS)('$paper $orientation with $columns per row is still complete, on its pages, with a figure in every cell', (format) => {
    const step: Step = { pose: 'virabhadrasana-b', side: 'both', label: FLOOD, note: FLOOD, seconds: 90 };
    const layout = layoutOf([{ name: FLOOD, repeat: 100, steps: [step] }, { name: FLOOD, steps: [step] }], {
      name: FLOOD, description: FLOOD, footer: FLOOD, print: { ...format, show: { cues: true } },
    });
    const pages = renderSheetPages(layout);
    const { margin, paper, footerBand } = layout;
    const lowest = paper.heightMm - margin - footerBand + ROUNDING;
    const cells = placedOn(layout);
    expect(cells).toHaveLength(4);
    for (const cell of cells) {
      expect(cell.y + cell.height).toBeLessThanOrEqual(lowest);
      const [top, bottom] = bodyOf(cell);
      expect(bottom - top).toBeGreaterThan(5);
      const [names, words] = ['names', 'words'].map((layer) => layerIn(cellIn(pages, cell.index), layer, [cell.x, cell.y])) as [PrintedLine[], PrintedLine[]];
      expect(outside([...names, ...words], cell)).toEqual([]);
      expect(lettersIn(names)).toBe(lettersOf(FLOOD + (cell.step.pose.sanskrit ?? '')));
      expect(lettersIn(words).endsWith(lettersOf(FLOOD))).toBe(true);
      expect(Math.max(...names.map((line) => line.bottom))).toBeLessThan(top);
      expect(Math.min(...words.map((line) => line.top))).toBeGreaterThan(bottom);
    }
    expect(lettersIn(layerIn(pages[0] ?? '', 'header'))).toBe(lettersOf(FLOOD + FLOOD));
  });
});

describe('what a step prints below its figure', () => {
  const STEP: Step = { pose: 'virabhadrasana-b', side: 'right', breath: 'exhale', count: 5, note: 'Soft shoulders' };

  test('is its breath, its count, its side and its note, unless the sheet says otherwise', () => {
    expect(wordsOf(STEP)).toBe('▼ 5 breaths R Soft shoulders');
    expect(wordsOf({ pose: 'tadasana' })).toBe('');
  });

  test('each has a switch of its own', () => {
    expect(wordsOf(STEP, { breath: false })).toBe('5 breaths R Soft shoulders');
    expect(wordsOf(STEP, { count: false })).toBe('▼ R Soft shoulders');
    expect(wordsOf(STEP, { side: false })).toBe('▼ 5 breaths Soft shoulders');
    expect(wordsOf(STEP, { notes: false })).toBe('▼ 5 breaths R');
    expect(wordsOf(STEP, { breath: false, count: false, notes: false })).toBe('R');
    expect(wordsOf(STEP, { cues: true })).toBe(`▼ 5 breaths R ${poseOf('virabhadrasana-b').cues.join(' ')} Soft shoulders`);
  });

  test('a time is written as a time, and `count` switches it off too', () => {
    const timeOf = (seconds: number): string => wordsOf({ pose: 'tadasana', seconds });
    expect([1, 30, 60, 90, 300, 605].map(timeOf)).toEqual(['1 s', '30 s', '1 min', '1:30 min', '5 min', '10:05 min']);
    expect(wordsOf({ pose: 'tadasana', seconds: 90 }, { count: false })).toBe('');
  });

  test('one breath is what every step has, so it is not printed', () => {
    expect(wordsOf({ pose: 'tadasana', breath: 'inhale', count: 1 })).toBe('▲');
  });
});

describe('the words around the cells', () => {
  test.each(LAYOUTS)('$paper $orientation with $columns per row: title, description, sections and footer are complete, on the page', (format) => {
    const steps = Array.from({ length: 5 }, (): Step => ({ pose: 'tadasana' }));
    const layout = layoutOf([{ name: SECTION, repeat: 12, steps }, { name: 'Boden', steps }], {
      name: TITLE, description: DESCRIPTION, footer: FOOTER, print: format,
    });
    const pages = renderSheetPages(layout);
    const { margin, paper, footerBand } = layout;
    const live = { x: margin, y: margin, width: paper.widthMm - 2 * margin, height: paper.heightMm - 2 * margin - footerBand };

    const header = layerIn(pages[0] ?? '', 'header');
    expect(lettersIn(header)).toBe(lettersOf(TITLE + DESCRIPTION));
    expect(outside(header, live)).toEqual([]);
    expect(crowded(header)).toEqual([]);
    expect(Math.max(...header.map(({ bottom }) => bottom))).toBeLessThan(layout.pages[0]?.cells[0]?.y ?? NaN);

    const [band] = layout.pages[0]?.cells ?? [];
    const printed = linesIn(/<g data-section="[^"]*">(.*?)<\/g>/s.exec(pages[0] ?? '')?.[1] ?? '');
    expect(lettersIn(printed)).toBe(lettersOf(`${SECTION}× 12`));
    expect(outside(printed, band as Box)).toEqual([]);

    pages.forEach((page, i) => {
      const footer = layerIn(page, 'footer');
      expect(lettersIn(footer)).toBe(lettersOf(`${FOOTER}${i + 1} / ${pages.length}`));
      expect(outside(footer, { ...live, y: live.y + live.height, height: footerBand + margin })).toEqual([]);
      const [last, ...lines] = footer.toReversed();
      expect(Math.max(...lines.map(({ right }) => right))).toBeLessThan(last?.left ?? NaN);
    });
  });

  test('a section is told once how often it is practised, also one without a name and one with the name of its neighbour', () => {
    const steps: Step[] = [{ pose: 'tadasana' }];
    const layout = layoutOf([
      { name: 'Sun', repeat: 3, steps }, { name: 'Sun', repeat: 2, steps }, { name: '', repeat: 4, steps }, { name: 'Rest', steps },
    ]);
    const bands = [...renderSheetPages(layout).join('').matchAll(/<g data-section="[^"]*">(.*?)<\/g>/gs)].map(([, band = '']) =>
      linesIn(band).map(({ text }) => text.replace('\u00a0', ' ')));
    expect(bands).toEqual([['Sun', '× 3'], ['Sun', '× 2'], ['× 4'], ['Rest']]);
  });
});

describe('the bundled sheets', () => {
  const sheets = [...library.sheets.values()];

  test.each([2, 3, 4, 5, 6, 7, 8])('with %i per row print nothing smaller than the smallest print', (columns) => {
    for (const sheet of sheets) {
      const pages = renderSheetPages(layoutSheet({ ...sheet, print: { ...sheet.print, columns, show: { ...sheet.print.show, cues: true } } }));
      expect(Math.min(...pages.flatMap((page) => linesIn(page)).map(({ size }) => size))).toBeGreaterThanOrEqual(SMALLEST);
    }
  });

  test('print their whole description', () => {
    for (const sheet of sheets) {
      const [first = ''] = renderSheetPages(layoutSheet(sheet));
      expect(lettersIn(layerIn(first, 'header'))).toBe(lettersOf(sheet.name + (sheet.description ?? '')));
    }
  });
});
