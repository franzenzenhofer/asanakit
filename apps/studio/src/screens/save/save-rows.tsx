import type { JSX } from 'preact';
import type { SaveSheet, Ticks } from '../../remix/save-list.js';
import { Checkbox } from '../../ui/checkbox.js';
import { rowWords, sheetWords } from './words.js';

interface SaveRowsProps {
  readonly sheet: SaveSheet;
  readonly ticks: Ticks;
  readonly onToggle: (key: string) => void;
}

/** One sheet of the list. Where it has the asana at several steps, its name stands above them and each step has a tick of its own. */
export const SaveRows = ({ sheet, ticks, onToggle }: SaveRowsProps): JSX.Element => {
  const { name, rows } = sheet;
  const boxes = rows.map((row) => {
    const texts = rows.length > 1 ? { label: rowWords(row) ?? '' } : { label: name, note: sheetWords(sheet) };
    return <Checkbox key={row.key} {...texts} checked={ticks.has(row.key)} onToggle={() => onToggle(row.key)} />;
  });
  if (rows.length === 1) return <>{boxes}</>;
  return (
    <div class="save-steps" role="group" aria-label={name}>
      <p>{name}</p>
      {boxes}
    </div>
  );
};
