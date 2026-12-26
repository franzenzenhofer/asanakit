import type { JSX, RefObject } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { renameSection, repeatSection } from '../../engine/sheet-edits.js';
import type { ReadSection, ReadStep } from '../../engine/sheet-reading.js';
import { practiceWords, roundsWords } from '../../engine/step-words.js';
import type { Session } from '../../store/session.js';
import { Button, pressed } from '../../ui/button.js';
import { Figure } from '../../ui/figure.js';
import { Icon } from '../../ui/icon.js';
import { ObjectRow } from '../../ui/object-row.js';
import { Stepper } from '../../ui/stepper.js';
import { noFigureWords } from '../words.js';
import { NameField } from './name-field.js';
import { roundsUnit, sectionName } from './words.js';

/** 108 rounds of the sun salutation are the most that is practised. */
const ROUNDS = { min: 1, max: 108, step: 1 };

/** The figure has said number, name and hold aloud, so beside it they are only seen. */
const Step = ({ step: { figure, words } }: { readonly step: ReadStep }): JSX.Element => {
  const isMissing = 'missing' in figure;
  return (
    <ObjectRow
      cover={!isMissing && <Figure view={figure} place="thumb" caption={words} />}
      name={<span class="object-name" aria-hidden={!isMissing}><span class="step-number">{words.numbers.join(' + ')}</span>{words.name}</span>}
    >
      <p aria-hidden={!isMissing}>{practiceWords(words)}</p>
      {isMissing && <p class="step-missing">{noFigureWords(figure.missing)}</p>}
    </ObjectRow>
  );
};

interface SectionCommands {
  readonly session: Session<'sheet'>;
  /** Opens the settings of a section, or closes them when they are open. */
  readonly onToggle: (index: number) => void;
  readonly onRemove: (index: number) => void;
}

interface SectionProps extends SectionCommands {
  readonly section: ReadSection;
  readonly index: number;
  readonly isOpen: boolean;
  /** Whether it was just made, and waits for its name. */
  readonly isNew: boolean;
}

const Settings = ({ section: { name, repeat }, index, isNew, session, onToggle, onRemove }: SectionProps): JSX.Element => (
  <div class="section-settings">
    <NameField
      label="Name of this section"
      name={name}
      session={session}
      rename={(sheet, next) => renameSection(sheet, index, next)}
      onEnter={() => onToggle(index)}
      startsHere={isNew}
    />
    <Stepper label="Rounds" amount={repeat} limits={ROUNDS} unit={roundsUnit} onChange={(next) => session.change((sheet) => repeatSection(sheet, index, next))} />
    <Button kind="destructive" onClick={() => onRemove(index)}>Remove section</Button>
  </div>
);

const Section = (props: SectionProps): JSX.Element => {
  const { section: { name, repeat, steps }, index, isOpen } = props;
  const button = useRef<HTMLButtonElement>(null);
  const rounds = roundsWords(repeat);
  const toggle = (): void => {
    // The settings go away with what has the focus in them.
    button.current?.focus();
    props.onToggle(index);
  };
  return (
    <section class="builder-section" data-open={isOpen}>
      <h2>
        <button ref={button} type="button" class="section-button" aria-expanded={isOpen} onClick={pressed(toggle)}>
          <span class="section-name">{sectionName(name, index)}</span>
          {rounds !== undefined && <span class="section-rounds">{rounds}</span>}
          <Icon name={isOpen ? 'shut' : 'open'} />
        </button>
      </h2>
      {isOpen && <Settings {...props} onToggle={toggle} />}
      {steps.length === 0
        ? <p class="section-empty">No asanas yet.</p>
        : <ol class="object-rows">{steps.map((step) => <Step key={step.words.numbers[0]} step={step} />)}</ol>}
    </section>
  );
};

/** Drawn again only when something in it changes: a letter in the name of a long sheet must not wait for all its steps. */
const StillSection = ({ section, index, isOpen, isNew, session, onToggle, onRemove }: SectionProps): JSX.Element => useMemo(
  () => <Section section={section} index={index} isOpen={isOpen} isNew={isNew} session={session} onToggle={onToggle} onRemove={onRemove} />,
  [section, index, isOpen, isNew, session, onToggle, onRemove],
);

/** The section whose settings are open. */
export interface OpenSection {
  readonly index: number;
  readonly isNew: boolean;
}

interface SectionListProps extends SectionCommands {
  readonly sections: readonly ReadSection[];
  readonly open: OpenSection | undefined;
  /** Takes the focus when the section that had it is gone. */
  readonly place: RefObject<HTMLDivElement>;
}

/** The sheet as a list: each section with its settings behind its name, and its steps in order. */
export const SectionList = ({ sections, open, place, ...commands }: SectionListProps): JSX.Element => (
  <div ref={place} class="builder-sections" role="group" aria-label="Sections" tabIndex={-1}>
    {sections.map((section, index) => (
      <StillSection key={index} section={section} index={index} isOpen={open?.index === index} isNew={open?.index === index && open.isNew} {...commands} />
    ))}
  </div>
);
