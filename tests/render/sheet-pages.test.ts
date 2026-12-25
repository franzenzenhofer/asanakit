import { describe, expect, it } from 'vitest';
import {
  buildPrintableHtml,
  completeSheet,
  expandSequence,
  layoutSheet,
  type PoseSources,
  renderSheetPages,
  type SheetSpec,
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
