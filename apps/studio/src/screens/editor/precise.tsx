import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { Disclosure } from '../../ui/disclosure.js';
import type { Panel, PanelProps } from './panel.js';
import { PreciseAngles } from './precise-angles.js';
import { PreciseCamera } from './precise-camera.js';
import { PreciseMuscles } from './precise-muscles.js';
import { PreciseText } from './precise-text.js';

const PARTS: readonly Panel[] = [
  { label: 'Joints', Content: PreciseAngles },
  { label: 'Camera', Content: PreciseCamera },
  { label: 'Muscles', Content: PreciseMuscles },
  { label: 'Text', Content: PreciseText },
];

/** What somebody opened stays open, for every asana, as long as the page is loaded. */
const openParts = signal<readonly string[]>(['Joints']);

const toggle = (label: string): void => {
  const open = openParts.value;
  openParts.value = open.includes(label) ? open.filter((one) => one !== label) : [...open, label];
};

/** For whoever knows the terms: every angle in degrees, the camera, the muscles, and the text itself. */
export const Precise = (props: PanelProps): JSX.Element => (
  <>
    {PARTS.map(({ label, Content }) => {
      const isOpen = openParts.value.includes(label);
      return <Disclosure key={label} label={label} open={isOpen} onToggle={() => toggle(label)}>{isOpen && <Content {...props} />}</Disclosure>;
    })}
  </>
);
