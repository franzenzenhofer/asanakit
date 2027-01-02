import type { JSX } from 'preact';
import type { FigureView } from '../../engine/render.js';
import { showsMuscles, toggleMuscles } from '../../store/shown-muscles.js';
import { SwitchButton } from '../../ui/round-button.js';
import type { Viewing } from './use-views.js';
import type { Switch3d } from './view-3d.js';
import { hasMuscles, isFromBehind, turnedRound } from './views.js';

interface AsanaLooksProps extends Pick<Viewing, 'views' | 'setViews' | 'setLook'> {
  /** The asana on the side that is shown. */
  readonly view: FigureView;
  readonly in3d: Switch3d;
}

/** Four ways to look at it, each on or off. What this asana has not stays in its place and says why. */
export const AsanaLooks = ({ view: { pose }, views, setViews, setLook, in3d: { state, turnOn, turnOff } }: AsanaLooksProps): JSX.Element => {
  const isIn3d = state.step !== 'off';
  const hasSides = pose.shows !== undefined;
  const isMuscled = hasMuscles(pose);
  return (
    <div class="asana-looks" role="group" aria-label="Ways to look at it">
      <SwitchButton
        icon="muscles" word="Muscles" isOn={isMuscled && showsMuscles.value} atLimit={!isMuscled} {...(isMuscled ? {} : { more: ', not known for this asana' })}
        onClick={toggleMuscles}
      />
      <SwitchButton
        icon="behind" word="Back view" isOn={!isIn3d && isFromBehind(pose, views.look)} atLimit={isIn3d} {...(isIn3d ? { more: ', turn the figure in 3D' } : {})}
        onClick={() => setLook((look) => turnedRound(pose, look))}
      />
      <SwitchButton icon="cube" word="3D" isOn={isIn3d} onClick={() => (isIn3d ? turnOff() : turnOn())} />
      <SwitchButton
        icon="mirror" word="Other side" isOn={views.isOtherSide} atLimit={!hasSides} {...(hasSides ? {} : { more: ', this asana has one side' })}
        onClick={() => setViews((now) => ({ ...now, isOtherSide: !now.isOtherSide }))}
      />
    </div>
  );
};
