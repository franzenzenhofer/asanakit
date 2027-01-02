import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { Chips } from '../ui/chips.js';
import { RangeField } from '../ui/range-field.js';
import { SearchField } from '../ui/search-field.js';
import { Select } from '../ui/select.js';
import { Stepper } from '../ui/stepper.js';
import { TextArea } from '../ui/text-area.js';
import { TextField } from '../ui/text-field.js';

const FAMILIES = [
  { value: 'all', label: 'All' },
  { value: 'yours', label: 'Yours', isOwn: true },
  { value: 'standing', label: 'Standing' },
  { value: 'seated', label: 'Seated' },
  { value: 'twist', label: 'Twists' },
] as const;

const LEVELS = [{ value: 'all', label: 'All levels' }, { value: '1', label: 'Level 1' }, { value: '3', label: 'Level 3' }] as const;

const PAPERS = [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'Letter' }] as const;

const breaths = (amount: number): string => (amount === 1 ? 'breath' : 'breaths');
const rounds = (amount: number): string => (amount === 1 ? 'round' : 'rounds');

const nothing = (): void => undefined;

const Finding = (): JSX.Element => {
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState<(typeof FAMILIES)[number]['value']>('yours');
  const [level, setLevel] = useState<(typeof LEVELS)[number]['value']>('3');
  return (
    <>
      <SearchField label="Search 140 asanas" value={query} onInput={setQuery} />
      <Chips label="Family" chips={FAMILIES} chosen={family} onChoose={setFamily} />
      <Chips label="Level" chips={LEVELS} chosen={level} onChoose={setLevel} />
    </>
  );
};

const Writing = (): JSX.Element => {
  const [name, setName] = useState('Warrior II, short stance');
  const [note, setNote] = useState('Bend the front knee until the shin is vertical.');
  return (
    <>
      <TextField label="Name" value={name} onInput={setName} hint="The name on your sheets." />
      <TextField label="Name" value={name} onInput={setName} error="Another sheet has this name. Choose another one." />
      <TextField label="Footer" value="Tuesday, 18:30" onInput={nothing} disabled hint="Turn on Footer to write one." />
      <TextArea label="Note" value={note} onInput={setNote} />
    </>
  );
};

const Selects = (): JSX.Element => {
  const [paper, setPaper] = useState<(typeof PAPERS)[number]['value']>('a4');
  return (
    <>
      <Select label="Paper" choices={PAPERS} chosen={paper} onChoose={setPaper} />
      <Select label="Orientation" choices={[{ value: 'portrait', label: 'Portrait' }]} chosen="portrait" onChoose={nothing} disabled />
    </>
  );
};

const Steppers = (): JSX.Element => {
  const [hold, setHold] = useState(5);
  const [repeat, setRepeat] = useState(1);
  return (
    <>
      <Stepper label="Hold" amount={hold} limits={{ min: 1, max: 60, step: 1 }} unit={breaths} onChange={setHold} />
      <Stepper label="Rounds" amount={repeat} limits={{ min: 1, max: 3, step: 1 }} unit={rounds} onChange={setRepeat} />
    </>
  );
};

const KNEE = { label: 'Flexion / Extension', span: { min: -8, max: 160 }, limits: { min: -360, max: 360 } };

const Ranges = (): JSX.Element => {
  const [bend, setBend] = useState(80);
  return (
    <>
      <RangeField {...KNEE} amount={bend} words={`Flexion ${bend}°`} note="Range: extension 8° to flexion 160°." onSlide={setBend} onSlideEnd={nothing} onType={setBend} />
      <RangeField {...KNEE} label="Azimuth" amount={0} words="none" note="A bone that points straight up has no azimuth." disabled onSlide={nothing} onSlideEnd={nothing} onType={nothing} />
    </>
  );
};

export const FieldBlocks = (): JSX.Element => (
  <section>
    <h2>Fields</h2>
    <Finding />
    <Writing />
    <Selects />
    <Steppers />
    <Ranges />
  </section>
);
