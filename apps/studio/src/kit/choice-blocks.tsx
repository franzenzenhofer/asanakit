import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { Checkbox } from '../ui/checkbox.js';
import { RadioList } from '../ui/radio-list.js';
import { Segmented } from '../ui/segmented.js';
import { Tabs } from '../ui/tabs.js';

const VIEWS = [{ value: '2d', label: '2D' }, { value: '3d', label: '3D' }] as const;

const ANGLES = [
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'three-quarter', label: '3/4' },
  { value: 'top', label: 'Top' },
] as const;

const PANELS = [
  { value: 'move', label: 'Move' },
  { value: 'choose', label: 'Choose' },
  { value: 'precise', label: 'Precise' },
  { value: 'details', label: 'Details' },
] as const;

const STYLES = [
  { value: 'stick', label: 'Hand-drawn', note: 'Default' },
  { value: 'blueprint', label: 'Ruled' },
  { value: 'outline', label: 'Outline', disabled: true },
] as const;

const nothing = (): void => undefined;

const Strips = (): JSX.Element => {
  const [view, setView] = useState<(typeof VIEWS)[number]['value']>('2d');
  const [angle, setAngle] = useState<(typeof ANGLES)[number]['value']>('front');
  const [panel, setPanel] = useState<(typeof PANELS)[number]['value']>('move');
  return (
    <>
      <Segmented label="View" choices={VIEWS} chosen={view} onChoose={setView} />
      <Segmented label="Angle" choices={ANGLES} chosen={angle} onChoose={setAngle} />
      <Segmented
        label="Fit to"
        choices={[{ value: 'one', label: 'One page' }, { value: 'two', label: 'Two pages', disabled: true }, { value: 'free', label: 'Free' }]}
        chosen="one"
        onChoose={nothing}
      />
      <Tabs label="Tools" tabs={PANELS} chosen={panel} onChoose={setPanel}>
        The panel of {panel}.
      </Tabs>
    </>
  );
};

const Checkboxes = (): JSX.Element => {
  const [bothSides, setBothSides] = useState(false);
  const [notes, setNotes] = useState(true);
  const [section, setSection] = useState<boolean | 'mixed'>('mixed');
  return (
    <>
      <Checkbox label="Move both sides together" checked={bothSides} onToggle={() => setBothSides(!bothSides)} />
      <Checkbox label="Include notes" checked={notes} onToggle={() => setNotes(!notes)} />
      <Checkbox label="Standing" checked={section} onToggle={() => setSection(section !== true)} />
      <Checkbox label="Keep screen on" checked={false} onToggle={nothing} disabled />
      <Checkbox label="Numbers" checked onToggle={nothing} disabled />
    </>
  );
};

export const ChoiceBlocks = (): JSX.Element => {
  const [style, setStyle] = useState<(typeof STYLES)[number]['value']>('stick');
  return (
    <section>
      <h2>Choices</h2>
      <Strips />
      <Checkboxes />
      <RadioList label="Figure style" choices={STYLES} chosen={style} onChoose={setStyle} />
    </section>
  );
};
