import { describe, expect, it, test } from 'vitest';
import {
  buildPrintableHtml,
  completeSheet,
  expandSequence,
  layoutSheet,
  PAPER_IDS,
  type PlacedCell,
  type PoseSources,
  renderSheetPages,
  type SheetLayout,
  type SheetSpec,
  type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const primarySheet = (): { sheet: SheetSpec; sources: PoseSources } => {
  const library = bundledLibrary();
  const primary = library.sequences.get('ashtanga-primary');
  if (primary === undefined) throw new Error('missing ashtanga-primary');
  const sheet = completeSheet({
    asanakit: 3,
    kind: 'sheet',
    id: 'primary-a4',
    name: 'Ashtanga Primary Series',
    footer: 'asanakit',
    sections: primary.sections,
  });
  return { sheet, sources: { library: library.poses } };
};

describe('layoutSheet', () => {
  it('paginates the Ashtanga primary onto a stable set of A4 pages', () => {
    const { sheet, sources } = primarySheet();
    const layout = layoutSheet(sheet, sources);

    const { paper } = layout;
    expect(paper.widthMm).toBe(210);
    expect(layout.pages.length).toBeGreaterThan(1);

    const steps = expandSequence(
      { asanakit: 3, kind: 'sequence', id: 'x', name: 'x', sections: [...sheet.sections] },
      sources,
    );
    const placed = layout.pages.flatMap((p) => p.cells.filter((c) => c.kind === 'pose'));
    expect(placed).toHaveLength(steps.length);

    // Every cell stays inside the printable area.
    for (const page of layout.pages) {
      for (const cell of page.cells) {
        expect(cell.x).toBeGreaterThanOrEqual(layout.margin - 1e-9);
        expect(cell.x + cell.width).toBeLessThanOrEqual(paper.widthMm - layout.margin + 1e-9);
        expect(cell.y + cell.height).toBeLessThanOrEqual(paper.heightMm - layout.margin - layout.footerBand + 1e-9);
      }
    }

    // A section band never sits orphaned at the bottom of a page.
    for (const page of layout.pages) {
      const last = page.cells.at(-1);
      expect(last?.kind).toBe('pose');
    }
  });
});

/** The names and the numbers of steps of the sections of one sheet. */
type Plan = readonly (readonly [name: string, steps: number])[];

const LONG_NAME = 'Standing poses that open the hips and lengthen the back of the legs, for the second half of the class';

const PLANS: readonly Plan[] = [
  ...[1, 2, 3, 7, 8, 9, 25, 60].map((steps): Plan => [['', steps]]),
  ...[1, 5, 33].map((steps): Plan => [['Standing', steps]]),
  [['Warm up', 3], ['Standing', 8], ['Seated', 13], ['Rest', 1]],
  [['', 2], ['Standing', 5], [LONG_NAME, 9]],
  Array.from({ length: 14 }, (_, i) => [`${LONG_NAME}, part ${i + 1}`, 1] as const),
];

const PRESENTATIONS: readonly Partial<SheetSpecInput>[] = [
  { header: 'Tuesday, 18:00', description: 'For everybody', footer: 'asanakit' },
  { show: { breath: false, sanskrit: false } },
];

/** Every step has its own label, so a lost or a repeated one shows. */
const plannedSheet = (plan: Plan, over: Partial<SheetSpecInput>): SheetSpec => {
  let step = 0;
  return completeSheet({
    asanakit: 3,
    kind: 'sheet',
    id: 'planned',
    name: 'Planned',
    ...over,
    sections: plan.map(([name, steps]) => ({
      name,
      steps: Array.from({ length: steps }, () => ({ pose: 'tadasana', label: `step ${(step += 1)}` })),
    })),
  });
};

const ROUNDING = 1e-9;

/** The last line of the header stands 11.5 mm below the margin. */
const HEADER_LINES = 11.5;

const overlap = (a: PlacedCell, b: PlacedCell): boolean =>
  a.x + a.width > b.x + ROUNDING && b.x + b.width > a.x + ROUNDING &&
  a.y + a.height > b.y + ROUNDING && b.y + b.height > a.y + ROUNDING;

const cellFaults = (cell: PlacedCell, top: number, { paper, margin, footerBand }: SheetLayout): string[] => [
  ...(cell.width > 0 && cell.height > 0 ? [] : ['has no size']),
  ...(cell.x >= margin - ROUNDING ? [] : ['is over the left edge']),
  ...(cell.x + cell.width <= paper.widthMm - margin + ROUNDING ? [] : ['is over the right edge']),
  ...(cell.y >= top - ROUNDING ? [] : ['is over the top']),
  ...(cell.y + cell.height <= paper.heightMm - margin - footerBand + ROUNDING ? [] : ['is over the bottom']),
];

/** Everything that is wrong with the pages of a sheet, in words. */
const pageFaults = (layout: SheetLayout): string[] =>
  layout.pages.flatMap(({ page, cells }) => {
    const top = layout.margin + (page === 1 ? HEADER_LINES : 0);
    return [
      ...(cells.length === 0 ? ['is blank'] : []),
      ...cells.flatMap((cell, i) => [
        ...cellFaults(cell, top, layout).map((fault) => `cell ${i + 1} ${fault}`),
        ...(cell.kind === 'section' && cells[i + 1]?.kind !== 'pose' ? [`the title "${cell.name}" stands alone`] : []),
        ...(cells.slice(i + 1).some((other) => overlap(cell, other)) ? [`cell ${i + 1} lies under another one`] : []),
      ]),
    ].map((fault) => `page ${page} ${fault}`);
  });

const COLUMNS = [1, 2, 3, 4, 5, 6, 7, 8];
const LAYOUTS = PAPER_IDS.flatMap((paper) =>
  (['portrait', 'landscape'] as const).flatMap((orientation) =>
    COLUMNS.map((columns) => ({ paper, orientation, columns })),
  ),
);

describe('every layout a sheet can ask for', () => {
  const sources: PoseSources = { library: bundledLibrary().poses };

  test.each(LAYOUTS)('$paper $orientation with $columns per row holds every step, on the page', (format) => {
    for (const plan of PLANS) {
      for (const presentation of PRESENTATIONS) {
        const layout = layoutSheet(plannedSheet(plan, { ...presentation, ...format }), sources);
        const where = JSON.stringify(plan);
        expect(pageFaults(layout), where).toEqual([]);

        const cells = layout.pages.flatMap((page) => page.cells);
        const poses = cells.filter((cell) => cell.kind === 'pose');
        const steps = plan.reduce((sum, [, count]) => sum + count, 0);
        const inOrder = Array.from({ length: steps }, (_, i) => `step ${i + 1}`);
        expect(poses.map((cell) => cell.step.label), where).toEqual(inOrder);

        const titles = cells.flatMap((cell) => (cell.kind === 'section' ? [cell.name] : []));
        expect(titles, where).toEqual(plan.map(([name]) => name).filter((name) => name !== ''));
      }
    }
  });

  test.each(PAPER_IDS)('one pose per page on %s landscape reaches down to the footer', (paper) => {
    const sheet = plannedSheet([['Standing', 2]], { paper, orientation: 'landscape', columns: 1 });
    const layout = layoutSheet(sheet, sources);
    const cell = layout.pages[0]?.cells.at(-1);
    expect(layout.pages).toHaveLength(2);
    expect((cell?.y ?? 0) + (cell?.height ?? 0)).toBeGreaterThan(layout.paper.heightMm - layout.margin - layout.footerBand - 5);
  });
});

describe('renderSheetPages', () => {
  it('renders byte-deterministic paper-sized page SVGs', () => {
    const { sheet, sources } = primarySheet();
    const layout = layoutSheet(sheet, sources);

    const first = renderSheetPages(layout);
    const second = renderSheetPages(layout);
    expect(first).toEqual(second);
    expect(first.length).toBe(layout.pages.length);
    expect(first[0]).toContain('width="210mm"');
    expect(first[0]).toContain('viewBox="0 0 210 297"');
    expect(first[0]).toContain('Ashtanga Primary Series');
    expect(first[0]).toContain(`1 / ${layout.pages.length}`);
  });

  it('wraps pages into a printable html carrier', () => {
    const { sheet, sources } = primarySheet();
    const layout = layoutSheet(sheet, sources);
    const html = buildPrintableHtml(renderSheetPages(layout), layout.paper, sheet.name);

    expect(html).toContain('@page { size: 210mm 297mm; margin: 0; }');
    expect(html).toContain('break-after: page');
    expect(html.match(/class="page"/g)).toHaveLength(layout.pages.length);
  });
});
