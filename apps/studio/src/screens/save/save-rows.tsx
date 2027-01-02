import type { JSX } from 'preact';
import type { SaveRow, SaveSheet, Ticks } from '../../remix/save-list.js';
import { Checkbox } from '../../ui/checkbox.js';
import { ReplacedFigure } from './replaced-figure.js';
import { rowWords, sheetWords } from './words.js';

interface SaveRowsProps {
  readonly sheet: SaveSheet;
  /** What tells it from another sheet of the same name. */
  readonly twin?: string | undefined;
  readonly ticks: Ticks;
  readonly onToggle: (key: string) => void;
}

interface RowProps extends Pick<SaveRowsProps, 'ticks' | 'onToggle'> {
  readonly sheet: SaveSheet;
  readonly row: SaveRow;
  readonly label: string;
  readonly note?: string | undefined;
}

/** What goes out is seen, too. The words beside it say what it is. */
const Row = ({ sheet: { source }, row: { key, does, places: [place] }, label, note, ticks, onToggle }: RowProps): JSX.Element => (
  <div class="save-row">
    <Checkbox label={label} note={note} checked={ticks.has(key)} onToggle={() => onToggle(key)} />
    {does === 'replaces' && place !== undefined && <ReplacedFigure source={source} place={place} />}
  </div>
);

/** One sheet of the list. Where it has the asana at several steps, its name stands above them and each step has a tick of its own. */
export const SaveRows = ({ sheet, twin, ...ticking }: SaveRowsProps): JSX.Element => {
  const { name, rows } = sheet;
  const [first, ...others] = rows;
  if (first !== undefined && others.length === 0) {
    const note = [sheetWords(sheet), twin].filter((words) => words !== undefined).join('. ');
    return <Row sheet={sheet} row={first} label={name} note={note === '' ? undefined : note} {...ticking} />;
  }
  return (
    <div class="save-steps" role="group" aria-label={name}>
      <p>{twin === undefined ? name : `${name}. ${twin}`}</p>
      {rows.map((row) => <Row key={row.key} sheet={sheet} row={row} label={rowWords(row) ?? ''} {...ticking} />)}
    </div>
  );
};
