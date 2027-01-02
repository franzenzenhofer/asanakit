import type { JSX, RefObject } from 'preact';
import { tickOf, tickOfAll, toggleAll, toggleSection, toggleStep, type Ticked } from '../../engine/insert-choice.js';
import type { ReadSection, ReadStep } from '../../engine/sheet-reading.js';
import { practiceWords, roundsWords } from '../../engine/step-words.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Figure } from '../../ui/figure.js';
import { ObjectRow } from '../../ui/object-row.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import type { Owned } from '../../ui/owner-words.js';
import { Skip } from '../../ui/skip.js';
import { useStepOwner, type StepOwner } from '../sheet/use-step-owner.js';
import { noFigureWords } from '../words.js';
import { sectionName } from './words.js';

interface StepRowProps {
  readonly step: ReadStep;
  readonly ownerOf: StepOwner;
  readonly isTicked: boolean;
  readonly onToggle: () => void;
}

const StepRow = ({ step, step: { figure, words }, ownerOf, isTicked, onToggle }: StepRowProps): JSX.Element => {
  const isMissing = 'missing' in figure;
  return (
    <ObjectRow
      cover={!isMissing && <Figure view={figure} place="sample" caption={words} />}
      name={<Checkbox label={`${words.numbers.join(' + ')} ${words.name}`} checked={isTicked} onToggle={onToggle} />}
    >
      <OwnerMark of={ownerOf(step)} form="short" />
      {/* The figure has said it aloud. */}
      <p aria-hidden={!isMissing}>{practiceWords(words)}</p>
      {isMissing && <p class="step-missing">{noFigureWords(figure.missing)}</p>}
    </ObjectRow>
  );
};

interface PartsListProps {
  readonly sections: readonly ReadSection[];
  /** Of the sheet. */
  readonly origin: Owned['origin'];
  readonly ticked: Ticked;
  readonly onTick: (ticked: Ticked) => void;
  /** What comes after the list. */
  readonly end: RefObject<HTMLElement>;
}

interface PartProps extends Omit<PartsListProps, 'sections' | 'origin' | 'end'> {
  readonly ownerOf: StepOwner;
  readonly section: ReadSection;
  readonly index: number;
}

const Part = ({ section: { name, repeat, steps }, index, ownerOf, ticked, onTick }: PartProps): JSX.Element => {
  const label = sectionName(name, index);
  const rounds = roundsWords(repeat);
  return (
    <section class="part" aria-label={label}>
      <div class="part-head">
        <Checkbox label={label} checked={tickOf(ticked, index, steps.length)} onToggle={() => onTick(toggleSection(ticked, index, steps.length))} />
        {rounds !== undefined && <span class="section-rounds">{rounds}</span>}
      </div>
      {steps.length === 0 ? <p class="section-empty">No asanas yet.</p> : (
        <ul class="object-rows step-rows">
          {steps.map((step, at) => (
            <StepRow key={at} step={step} ownerOf={ownerOf} isTicked={ticked.get(index)?.has(at) === true} onToggle={() => onTick(toggleStep(ticked, { section: index, step: at }))} />
          ))}
        </ul>
      )}
    </section>
  );
};

/** The sections of a sheet with their steps. The box of a section stands for all of its steps, and the first box for the whole sheet. */
export const PartsList = ({ sections, origin, end, ...ticks }: PartsListProps): JSX.Element => {
  const { ticked, onTick } = ticks;
  const ownerOf = useStepOwner(sections, origin);
  const counts = sections.map(({ steps }) => steps.length);
  if (sections.length === 0) return <p>This sheet has nothing in it yet.</p>;
  return (
    <div class="parts">
      <Checkbox label="The whole sheet" checked={tickOfAll(ticked, counts)} onToggle={() => onTick(toggleAll(ticked, counts))} />
      <Skip label="Go to Insert" to={end} />
      {sections.map((section, index) => <Part key={index} section={section} index={index} ownerOf={ownerOf} {...ticks} />)}
    </div>
  );
};
