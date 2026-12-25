import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import type { PoseSpec, SheetStep, StepPlace } from '@franzenzenhofer/asanakit-engine';
import { thumbnail } from '../state/library.js';
import type { StepPose } from '../state/step-pose.js';
import { duplicateStep, moveStep, patchStep, removeStep } from '../state/sheet-doc.js';
import { nextBreath, nextCount, nextSide } from './step-options.js';

export interface StepRowProps {
  readonly place: StepPlace;
  /** Where Move up and Move down lead. Nothing at the two ends of the sheet. */
  readonly up: StepPlace | undefined;
  readonly down: StepPlace | undefined;
  readonly step: SheetStep;
  readonly shown: StepPose;
}

/** The words the teacher knows the step by, and what is wrong when its pose cannot be shown. */
const StepName = ({ step, shown }: Pick<StepRowProps, 'step' | 'shown'>): JSX.Element =>
  'pose' in shown ? (
    <div class="name">{step.label ?? shown.pose.name}</div>
  ) : (
    <>
      <div class="name">{step.label ?? step.pose}</div>
      <p class="problem" role="note">{shown.problem} Remove this step or add another pose.</p>
    </>
  );

interface MoveButtonProps {
  readonly label: string;
  readonly sign: string;
  readonly from: StepPlace;
  readonly to: StepPlace | undefined;
}

const MoveButton = ({ label, sign, from, to }: MoveButtonProps): JSX.Element => (
  <button
    aria-label={label}
    disabled={to === undefined}
    style={to === undefined ? 'opacity:0.3' : ''}
    onClick={() => { if (to !== undefined) moveStep(from, to); }}
  >
    {sign}
  </button>
);

interface SideButtonProps extends Pick<StepRowProps, 'place' | 'step'> {
  readonly shows: PoseSpec['shows'];
}

/** A pose without a side has nothing to choose from; a side that is set can still be switched off. */
const SideButton = ({ place, step, shows }: SideButtonProps): JSX.Element => {
  const { side = 'none' } = step;
  const idle = side === 'none' && shows === undefined;
  return (
    <button
      class={side !== 'none' ? 'on' : ''}
      disabled={idle}
      style={idle ? 'opacity:0.3' : ''}
      onClick={() => patchStep(place, nextSide(step, shows))}
    >
      {side === 'none' ? 'side' : side}
    </button>
  );
};

/** One sheet step: thumbnail, name, and tap-to-cycle side / breath / count. */
export const StepRow = ({ place, up, down, step, shown }: StepRowProps): JSX.Element => {
  const thumb = useRef<HTMLDivElement>(null);
  const pose = 'pose' in shown ? shown.pose : undefined;

  useEffect(() => {
    if (thumb.current !== null) thumb.current.innerHTML = pose === undefined ? '' : thumbnail(pose);
  }, [pose]);

  const count = step.count ?? 1;

  return (
    <div class="step-row">
      <span class="thumb" ref={thumb} aria-hidden="true" />
      <div class="info">
        <StepName step={step} shown={shown} />
        <div class="opts">
          <SideButton place={place} step={step} shows={pose?.shows} />
          <button class={step.breath !== undefined ? 'on' : ''} onClick={() => patchStep(place, nextBreath(step))}>
            {step.breath ?? 'breath'}
          </button>
          <button class={count > 1 ? 'on' : ''} onClick={() => patchStep(place, nextCount(step))}>
            ×{count}
          </button>
        </div>
      </div>
      <div class="rowactions">
        <MoveButton label="Move up" sign="▲" from={place} to={up} />
        <MoveButton label="Move down" sign="▼" from={place} to={down} />
        <button aria-label="Duplicate" onClick={() => duplicateStep(place)}>⧉</button>
        <button aria-label="Remove" onClick={() => removeStep(place)}>✕</button>
      </div>
    </div>
  );
};
