import type { JSX } from 'preact';
import type { ReadSection, ReadStep } from '../../engine/sheet-reading.js';
import { practiceWords, roundsWords, spokenStep } from '../../engine/step-words.js';
import { formatRoute } from '../../router.js';
import { Figure } from '../../ui/figure.js';
import { Tally } from '../../ui/tally.js';
import { noFigureWords } from '../words.js';

/** The figure, which opens its asana, or its empty place with the reason. Either says the whole step to somebody who cannot see it. */
const StepFigure = ({ step: { figure, words, opens } }: { readonly step: ReadStep }): JSX.Element => {
  if (!('missing' in figure)) {
    const drawn = <Figure view={figure} place="stage" caption={words} sideKey />;
    return opens === undefined ? drawn : <a class="step-figure" href={formatRoute({ page: 'asana', id: opens })}>{drawn}</a>;
  }
  return (
    <div class="no-figure">
      <p class="visually-hidden">{spokenStep(words)}</p>
      <p>{noFigureWords(figure.missing)}</p>
    </div>
  );
};

/** The figure has said number, name, hold and note aloud, so here they are only seen. */
const Step = ({ step }: { readonly step: ReadStep }): JSX.Element => {
  const { words, sanskrit, cues } = step;
  const { numbers, name, hold, note } = words;
  return (
    <li class="step">
      <StepFigure step={step} />
      <div class="step-line" aria-hidden="true">
        <p class="step-name"><span class="step-number">{numbers.join(' + ')}</span>{name}</p>
        <p class="step-hold">{hold !== undefined && 'breaths' in hold && <Tally count={hold.breaths} />}{practiceWords(words)}</p>
      </div>
      {sanskrit !== undefined && <p class="step-sanskrit" lang="sa-Latn">{sanskrit}</p>}
      {cues.map((cue) => <p key={cue}>{cue}</p>)}
      {note !== undefined && <p class="step-note" aria-hidden="true">{note}</p>}
    </li>
  );
};

const Section = ({ section: { name, repeat, steps } }: { readonly section: ReadSection }): JSX.Element => (
  <section class="sheet-section">
    <div class="section-line">
      <h2>{name}</h2>
      <p>{roundsWords(repeat)}</p>
    </div>
    {steps.length > 0 && <ol class="steps">{steps.map((step) => <Step key={step.words.numbers[0]} step={step} />)}</ol>}
  </section>
);

/** A sheet from top to bottom, one step after the other, each with a large figure. */
export const ReadingList = ({ sections }: { readonly sections: readonly ReadSection[] }): JSX.Element => (
  <div class="reading-list">{sections.map((section, index) => <Section key={index} section={section} />)}</div>
);
