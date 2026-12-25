import type { JSX } from 'preact';
import { defaultProp, LANDMARK_IDS, type PropType } from '@franzenzenhofer/asanakit-engine';
import { commitGesture, dispatch, pose, type DispatchOptions } from '../state/doc.js';
import { SliderRow } from '../ui/slider-row.js';
import { shownProp } from './shown-prop.js';

interface Field {
  readonly key: string;
  readonly label: string;
  readonly kind: 'number' | 'landmark' | 'choice' | 'point';
  readonly choices?: readonly string[];
  readonly min?: number;
  readonly max?: number;
  readonly unit?: string;
}

/** A stature unit is the figure's height, so these read as fractions of a body. */
const M = { unit: '' } as const;
const DEG = { unit: '°', min: -180, max: 180 } as const;

/** Where a bolster, a chair or a blanket stands. */
const STANDING: readonly Field[] = [
  { key: 'at', label: 'Position', kind: 'point' },
  { key: 'yaw', label: 'Yaw', kind: 'number', ...DEG },
  { key: 'y', label: 'Lies at height', kind: 'number', min: 0, max: 0.5, ...M },
];

/**
 * Which knobs each prop exposes, and how far each one may travel - data, not
 * code branches. Every number gets a slider; nothing is left to a bare box.
 */
const PROP_FIELDS: Record<PropType, readonly Field[]> = {
  ground: [{ key: 'width', label: 'Width', kind: 'number', min: 0.2, max: 4, ...M }],
  mat: [
    { key: 'at', label: 'Position', kind: 'point' },
    { key: 'yaw', label: 'Yaw', kind: 'number', ...DEG },
    { key: 'length', label: 'Length', kind: 'number', min: 0.6, max: 2, ...M },
    { key: 'width', label: 'Width', kind: 'number', min: 0.15, max: 0.9, ...M },
    { key: 'thickness', label: 'Thickness', kind: 'number', min: 0.001, max: 0.05, ...M },
    { key: 'y', label: 'Height', kind: 'number', min: -0.2, max: 0.5, ...M },
  ],
  block: [
    { key: 'at', label: 'Under', kind: 'landmark' },
    { key: 'height', label: 'Height', kind: 'number', min: 0.04, max: 0.3, ...M },
    { key: 'width', label: 'Width', kind: 'number', min: 0.05, max: 0.4, ...M },
    { key: 'rotation', label: 'Rotation', kind: 'number', ...DEG },
  ],
  strap: [
    { key: 'from', label: 'From', kind: 'landmark' },
    { key: 'to', label: 'To', kind: 'landmark' },
    { key: 'sag', label: 'Sag', kind: 'number', min: 0, max: 0.2, ...M },
  ],
  wall: [
    { key: 'x', label: 'Distance', kind: 'number', min: -2, max: 2, ...M },
    { key: 'facing', label: 'Facing', kind: 'choice', choices: ['left', 'right'] },
  ],
  bolster: [
    ...STANDING,
    { key: 'length', label: 'Length', kind: 'number', min: 0.1, max: 0.8, ...M },
    { key: 'diameter', label: 'Diameter', kind: 'number', min: 0.03, max: 0.3, ...M },
  ],
  chair: [
    ...STANDING,
    { key: 'seatHeight', label: 'Seat height', kind: 'number', min: 0.1, max: 0.5, ...M },
    { key: 'backHeight', label: 'Back height', kind: 'number', min: 0.05, max: 0.5, ...M },
    { key: 'width', label: 'Width', kind: 'number', min: 0.15, max: 0.6, ...M },
    { key: 'depth', label: 'Depth', kind: 'number', min: 0.15, max: 0.6, ...M },
  ],
  blanket: [
    ...STANDING,
    { key: 'width', label: 'Width', kind: 'number', min: 0.1, max: 1.2, ...M },
    { key: 'length', label: 'Length', kind: 'number', min: 0.1, max: 1.2, ...M },
    { key: 'thickness', label: 'Thickness', kind: 'number', min: 0.005, max: 0.2, ...M },
  ],
};

/** Every control reports whether the finger is still down, so a drag is ONE undo step. */
type Change = (value: unknown, options: DispatchOptions) => void;

const PointControl = ({ value, onChange }: { value: unknown; onChange: Change }): JSX.Element => {
  const point = Array.isArray(value) ? (value as number[]) : [0, 0];
  const axis = (i: number, label: string): JSX.Element => (
    <SliderRow
      label={label}
      value={point[i] ?? 0}
      min={-1}
      max={1}
      unit=""
      onChange={(v, options) => onChange(point.map((p, j) => (j === i ? v : p)), options)}
      onCommit={commitGesture}
    />
  );
  return (
    <>
      {axis(0, 'Across (x)')}
      {axis(1, 'Along (z)')}
    </>
  );
};

const FieldControl = ({ field, value, onChange }: { field: Field; value: unknown; onChange: Change }): JSX.Element => {
  if (field.kind === 'point') return <PointControl value={value} onChange={onChange} />;

  if (field.kind === 'landmark' || field.kind === 'choice') {
    const options = field.kind === 'landmark' ? LANDMARK_IDS : (field.choices ?? []);
    return (
      <div class="field">
        <label>{field.label}</label>
        <select
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange((e.target as HTMLSelectElement).value, { transient: false })}
        >
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <SliderRow
      label={field.label}
      value={typeof value === 'number' ? value : 0}
      min={field.min ?? 0}
      max={field.max ?? 1}
      unit={field.unit ?? ''}
      onChange={onChange}
      onCommit={commitGesture}
    />
  );
};

/** The things around the figure. */
export const PropsPanel = (): JSX.Element => {
  const props = pose.value.props ?? [];

  const update = (index: number, patch: Record<string, unknown>, options: DispatchOptions): void => {
    dispatch(
      { type: 'set-props', props: props.map((p, i) => (i === index ? { ...p, ...patch } : p)) },
      options,
    );
  };

  const remove = (index: number): void => {
    dispatch({ type: 'set-props', props: props.filter((_, i) => i !== index) });
  };

  const add = (type: PropType): void => {
    dispatch({ type: 'set-props', props: [...props, defaultProp(type)] });
  };

  return (
    <div>
      {props.length === 0 && (
        <p class="panel-hint">No props yet. A mat grounds a pose; a block, a bolster or a chair supports it.</p>
      )}
      {props.map((prop, i) => {
        const shown = shownProp(prop);
        return (
          <div key={`${prop.type}-${i}`} class="prop-card">
            <div class="prop-head">
              <label>{prop.type}</label>
              <button class="btn subtle danger" onClick={() => remove(i)}>
                Remove
              </button>
            </div>
            {PROP_FIELDS[prop.type].map((field) => (
              <FieldControl
                key={field.key}
                field={field}
                value={shown[field.key]}
                onChange={(v, options) => update(i, { [field.key]: v }, options)}
              />
            ))}
          </div>
        );
      })}
      <div class="field">
        <label>Add a prop</label>
        <div class="chips" style="flex-wrap:wrap">
          {(Object.keys(PROP_FIELDS) as PropType[]).map((type) => (
            <button key={type} class="chip" onClick={() => add(type)}>
              + {type}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
