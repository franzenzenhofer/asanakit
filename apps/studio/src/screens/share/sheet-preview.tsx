import type { JSX } from 'preact';
import type { ReadStep, SheetReading } from '../../engine/sheet-reading.js';
import { practiceWords, roundsWords, spokenStep } from '../../engine/step-words.js';
import { Figure } from '../../ui/figure.js';
import { Tally } from '../../ui/tally.js';
import { noFigureWords } from '../words.js';

/** As many figures as stand side by side on a phone. */
const SHOWN = 2;

/** The figure says the whole step aloud, so the words below it are only seen. */
const Sample = ({ step: { figure, words } }: { readonly step: ReadStep }): JSX.Element => (
  <li>
    {'missing' in figure
      ? <><p class="visually-hidden">{spokenStep(words)}</p><p class="share-gap">{noFigureWords(figure.missing)}</p></>
      : <Figure view={figure} place="sample" caption={words} sideKey />}
    <div aria-hidden="true">
      <p class="share-step">{words.name}</p>
      <p class="share-hold">{words.hold !== undefined && 'breaths' in words.hold && <Tally count={words.hold.breaths} />}{practiceWords(words)}</p>
    </div>
  </li>
);

/** How a sheet begins, so that everybody sees which one it is. */
export const SheetPreview = ({ reading: { sections: [first] } }: { readonly reading: SheetReading }): JSX.Element => {
  if (first === undefined) return <p>This sheet has no steps yet.</p>;
  const { name, repeat, steps } = first;
  return (
    <section class="share-preview">
      <div class="section-line"><h4>{name}</h4><p>{roundsWords(repeat)}</p></div>
      <ol>{steps.slice(0, SHOWN).map((step) => <Sample key={step.words.numbers[0]} step={step} />)}</ol>
    </section>
  );
};
