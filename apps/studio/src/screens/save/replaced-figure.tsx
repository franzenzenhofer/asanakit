import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Source } from '../../engine/work.js';
import type { StepPlace } from '../../engine/step-edits.js';
import type { StyledView } from '../../engine/render.js';
import { Figure } from '../../ui/figure.js';

interface ReplacedFigureProps {
  readonly source: Source;
  readonly place: StepPlace;
}

const readView = async (source: Source, { section, step }: StepPlace): Promise<StyledView | undefined> => {
  const { readSheet } = await import('../../engine/sheet-reading.js');
  const { sections } = await readSheet(source);
  const figure = sections.find(({ at }) => at === section)?.steps[step]?.figure;
  return figure === undefined || 'missing' in figure ? undefined : figure;
};

/** What would go out of a sheet, as the sheet shows it. Silent, because the words beside it have its name. */
export const ReplacedFigure = ({ source, place }: ReplacedFigureProps): JSX.Element => {
  const [view, setView] = useState<StyledView>();
  const { text } = source;
  const { section, step } = place;
  useEffect(() => {
    let isWanted = true;
    readView(source, place).then(
      (found) => { if (isWanted) setView(found); },
      (reason: unknown) => console.error('asanakit Studio: no figure for a step.', reason),
    );
    return (): void => { isWanted = false; };
  }, [text, section, step]);
  return <span class="save-figure" aria-hidden="true">{view !== undefined && <Figure view={view} place="thumb" caption="beside" />}</span>;
};
