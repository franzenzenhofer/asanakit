import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { inLines, riseOf, type Rise } from '../../engine/rise.js';
import type { ReadSection, ReadStep } from '../../engine/sheet-reading.js';
import { readWords, roundsWords, spokenStep } from '../../engine/step-words.js';
import { Figure } from '../../ui/figure.js';
import { Ground } from '../../ui/ground.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import type { Owned } from '../../ui/owner-words.js';
import { useWide } from '../../ui/use-wide.js';
import { noFigureWords } from '../words.js';
import { SectionLinks } from './section-links.js';
import { stepAddress } from './step-address.js';
import { useStepOwner, type StepOwner } from './use-step-owner.js';

/** As many as the style sheet puts into a line. */
const COLUMNS = { phone: 1, laptop: 2 } as const;

/** Empty when there is none: the words below the ground say why. */
const StepFigure = ({ step: { figure, words } }: { readonly step: ReadStep }): JSX.Element => (
  <div class="step-figure">{'missing' in figure || <Figure view={{ ...figure, ground: 'page' }} place="step" caption={words} />}</div>
);

/** For a step without a figure, whose words would say the whole step to somebody who cannot see it. */
const NoFigure = ({ step: { figure, words } }: { readonly step: ReadStep }): JSX.Element | null => ('missing' in figure
  ? <><p class="visually-hidden">{spokenStep(words)}</p><p class="no-figure">{noFigureWords(figure.missing)}</p></>
  : null);

/** The figure has said hold and note aloud, so here they are only seen. */
const StepText = ({ step, ownerOf }: Pick<StepProps, 'step' | 'ownerOf'>): JSX.Element => {
  const { words, sanskrit, cues, opens } = step;
  const practice = readWords(words);
  return (
    <div class="step-words">
      <NoFigure step={step} />
      <p class="step-name" aria-hidden={opens === undefined}>{opens === undefined ? words.name : <a href={stepAddress(opens)}>{words.name}</a>}</p>
      <OwnerMark of={ownerOf(step)} />
      {sanskrit !== undefined && <p class="step-sanskrit" lang="sa-Latn">{sanskrit}</p>}
      {practice !== '' && <p class="step-practice" aria-hidden="true">{practice}</p>}
      {cues.map((cue) => <p key={cue} class="step-cue">{cue}</p>)}
      {words.note !== undefined && <p class="step-note" aria-hidden="true">{words.note}</p>}
    </div>
  );
};

interface StepProps {
  readonly step: ReadStep;
  readonly ownerOf: StepOwner;
  /** Of the highest figure in its line. */
  readonly rise: Rise;
}

/** The ground lies in the list and not in the step, so that the steps of one line stand on one. */
const Step = ({ step, ownerOf, rise }: StepProps): JSX.Element => (
  <li class="step" data-rise={rise}>
    <Ground />
    <div class="step-place">
      <StepFigure step={step} />
      <StepText step={step} ownerOf={ownerOf} />
    </div>
  </li>
);

/** A step without a figure has the room of a low one. */
const risesOf = (steps: readonly ReadStep[]): readonly Rise[] => steps.map(({ figure }) => ('missing' in figure ? 1 : riseOf(figure)));

const Section = ({ section: { name, repeat, steps }, ownerOf }: { readonly section: ReadSection; readonly ownerOf: StepOwner }): JSX.Element => {
  const columns = useWide() ? COLUMNS.laptop : COLUMNS.phone;
  const rises = useMemo(() => inLines(risesOf(steps), columns), [steps, columns]);
  return (
    <section class="sheet-section">
      <div class="section-line">
        <h2 tabIndex={-1}>{name}</h2>
        <p>{roundsWords(repeat)}</p>
      </div>
      {steps.length > 0 && (
        <ol class="steps">
          {steps.map((step, index) => <Step key={step.words.numbers[0]} step={step} ownerOf={ownerOf} rise={rises[index] as Rise} />)}
        </ol>
      )}
    </section>
  );
};

/** A sheet from top to bottom: large figures, each line of them on one ground. */
export const ReadingList = ({ sections, origin }: { readonly sections: readonly ReadSection[]; readonly origin: Owned['origin'] }): JSX.Element => {
  const ownerOf = useStepOwner(sections, origin);
  return (
    <div class="reading-list">
      <SectionLinks sections={sections} />
      {sections.map((section, index) => <Section key={index} section={section} ownerOf={ownerOf} />)}
    </div>
  );
};
