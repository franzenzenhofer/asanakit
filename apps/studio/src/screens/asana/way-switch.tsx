import type { JSX } from 'preact';
import { MessagePlace } from '../../ui/message.js';
import { Segmented } from '../../ui/segmented.js';
import type { Switch3d } from './view-3d.js';
import { FAULT_3D, STATUS_3D } from './words.js';

const WAYS = [{ value: '2d', label: '2D' }, { value: '3d', label: '3D' }] as const;

/** The switch, and beside it what 3D is doing, so nothing moves when that changes. */
export const WaySwitch = ({ state, turnOn, turnOff }: Switch3d): JSX.Element => (
  <div class="way-switch">
    <Segmented
      label="Show the figure in"
      choices={WAYS}
      chosen={state.step === 'off' ? '2d' : '3d'}
      onChoose={(way) => (way === '3d' ? turnOn() : turnOff())}
    />
    <p role="status">{STATUS_3D[state.step]}</p>
  </div>
);

/** Why the figure is in 2D again, and the way to try once more. */
export const WayFault = ({ state, turnOn }: Switch3d): JSX.Element => {
  const fault = state.step === 'off' ? state.fault : undefined;
  return <MessagePlace message={fault && { text: FAULT_3D[fault], tone: 'error', actions: [{ label: 'Retry', run: turnOn }] }} />;
};
