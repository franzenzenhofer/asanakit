import type { JSX } from 'preact';
import { Button } from '../../ui/button.js';
import { Rows, Shelves, Tiles } from './asana-cards.js';
import { ALL, type Filters } from './filters.js';
import { byFamily, type Found } from './find.js';
import { beyondWords, filterWords, NO_NAME } from './words.js';

interface ResultsProps {
  readonly found: Found;
  readonly chosen: Filters;
  /** Takes the filters away. */
  readonly onClear: () => void;
}

/** What has the typed name. The chips are away meanwhile, so a line says what they still do. */
export const Results = ({ found: { asanas, near, isBeyond }, chosen, onClear }: ResultsProps): JSX.Element => {
  const where = filterWords(chosen);
  return (
    <>
      {where !== undefined && <div class="tiles-line"><p>{isBeyond ? beyondWords(where) : `Only in ${where}`}</p><Button onClick={onClear}>Clear filters</Button></div>}
      {asanas.length > 0 && <Rows asanas={asanas} />}
      {asanas.length === 0 && <div class="nothing-found"><h2>{NO_NAME}</h2>{near.length > 0 && <p>Near to it</p>}</div>}
      {near.length > 0 && <Tiles asanas={near} />}
    </>
  );
};

/** With everything on it each family has its name, and a chosen one has it on its chip. */
export const LibraryShelf = ({ found: { asanas }, chosen, onClear }: ResultsProps): JSX.Element => {
  if (asanas.length === 0) return <div class="nothing-found"><h2>{`No asana in ${filterWords(chosen) ?? 'the Library'}`}</h2><Button onClick={onClear}>Clear filters</Button></div>;
  return chosen.shelf === ALL ? <Shelves shelves={byFamily(asanas)} /> : <Tiles asanas={asanas} />;
};
