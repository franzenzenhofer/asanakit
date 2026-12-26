import type { JSX } from 'preact';
import {
  columnsFor, fitChoices, fitOf, isPracticeShown, ORIENTATION_CHOICES, PAPER_CHOICES, perRowChoices, togglePractice, STYLE_CHOICES,
  type PrintedSheet, type PrintEdit,
} from '../../engine/print-choices.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Segmented } from '../../ui/segmented.js';
import { Select } from '../../ui/select.js';
import { TextField } from '../../ui/text-field.js';

interface PrintToolsProps {
  readonly sheet: PrintedSheet;
  /** How many asanas stand in a row on the pages that are seen. */
  readonly inRow: number;
  readonly choose: (edit: PrintEdit) => void;
}

/** A number to choose under Free, and otherwise the one that was found, which nobody can change there. */
const PerRow = ({ sheet: { print: { columns } }, inRow, choose }: PrintToolsProps): JSX.Element => {
  if (typeof columns !== 'number') return <div class="found"><p>Asanas per row</p><p>{inRow}, chosen to fit</p></div>;
  return <Select label="Asanas per row" choices={perRowChoices(columns)} chosen={String(columns)} onChoose={(count) => choose({ columns: Number(count) })} />;
};

/** What stands on the pages beside the figures and their names. */
const Included = ({ sheet: { print: { show } }, choose }: Omit<PrintToolsProps, 'inRow'>): JSX.Element => (
  <div role="group" aria-label="On the pages">
    <Checkbox label="Sanskrit" checked={show.sanskrit} onToggle={() => choose({ show: { sanskrit: !show.sanskrit } })} />
    <Checkbox label="Breaths and sides" checked={isPracticeShown(show)} onToggle={() => choose({ show: togglePractice(show) })} />
    <Checkbox label="Numbers" checked={show.numbers} onToggle={() => choose({ show: { numbers: !show.numbers } })} />
    <Checkbox label="Cues" checked={show.cues} onToggle={() => choose({ show: { cues: !show.cues } })} />
    <Checkbox label="Notes" checked={show.notes} onToggle={() => choose({ show: { notes: !show.notes } })} />
  </div>
);

/** Everything a teacher chooses for the paper. The pages follow at once. */
export const PrintTools = (props: PrintToolsProps): JSX.Element => {
  const { sheet: { print, footer = '' }, inRow, choose } = props;
  const { columns, paper, orientation, style } = print;
  return (
    <section class="print-tools" aria-label="Choices for the print">
      <div>
        <h2>Fit to</h2>
        <Segmented label="Fit to" choices={fitChoices(columns)} chosen={fitOf(columns)} onChoose={(fit) => choose({ columns: columnsFor(fit, inRow) })} />
      </div>
      <div class="print-pair">
        <Select label="Paper" choices={PAPER_CHOICES} chosen={paper} onChoose={(chosen) => choose({ paper: chosen })} />
        <Select label="Orientation" choices={ORIENTATION_CHOICES} chosen={orientation} onChoose={(chosen) => choose({ orientation: chosen })} />
        <PerRow {...props} />
        <Select label="Style" choices={STYLE_CHOICES} chosen={style} onChoose={(chosen) => choose({ style: chosen })} />
      </div>
      <Included {...props} />
      <TextField label="Footer" value={footer} onInput={(text) => choose({ footer: text })} />
    </section>
  );
};
