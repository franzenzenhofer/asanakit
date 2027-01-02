import type { JSX, RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { isSameView, nextTurn } from '../../engine/angles.js';
import { figureWords } from '../../engine/figure-words.js';
import type { StyledView } from '../../engine/render.js';
import { figureIn3d, loadViewer, resolveCamera, turnOf, turnWords, type CameraAngles, type CameraInput, type CreateViewer, type Viewer } from '../../engine/viewer.js';
import { SideKey } from '../../ui/side-key.js';

/** Why there is no 3D: it did not arrive, this browser cannot draw it, or the device took its memory away. */
export type Fault3d = 'not-loaded' | 'not-started' | 'stopped';

/** `off` is 2D, with a fault when 3D was wanted and did not work. */
export type State3d =
  | { readonly step: 'off'; readonly fault?: Fault3d }
  | { readonly step: 'loading' }
  | { readonly step: 'on'; readonly create: CreateViewer };

export interface Switch3d {
  readonly state: State3d;
  readonly turnOn: () => void;
  readonly turnOff: (fault?: Fault3d) => void;
}

/** 3D begins off with every asana, and nothing of it is loaded before it is turned on. */
export const use3d = (): Switch3d => {
  const [state, setState] = useState<State3d>({ step: 'off' });
  // Whoever went back to 2D meanwhile stays there.
  const arrive = (next: State3d): void => setState((now) => (now.step === 'loading' ? next : now));
  return {
    state,
    turnOn: (): void => {
      setState({ step: 'loading' });
      loadViewer().then((create) => arrive({ step: 'on', create }), () => arrive({ step: 'off', fault: 'not-loaded' }));
    },
    turnOff: (fault) => setState(fault === undefined ? { step: 'off' } : { step: 'off', fault }),
  };
};

export interface View3dProps {
  readonly create: CreateViewer;
  readonly view: StyledView;
  /** Where the figure is seen from. The caller has it, because the drawing in 2D is seen from there too. */
  readonly camera: CameraInput;
  readonly onTurn: (camera: CameraAngles) => void;
  readonly onFault: (fault: Fault3d) => void;
  /** There is a new picture of the figure, from this side or in this size. */
  readonly onDraw?: (viewer: Viewer) => void;
  /** Which limbs are the right ones, in words below the figure. */
  readonly sideKey?: boolean;
}

const paperOf = (place: Element): string => getComputedStyle(place).getPropertyValue('--paper').trim();

/** Puts a viewer into the place for as long as it is on the page, and keeps the figure and the camera in it up to date. */
const useViewerIn = ({ create, view, view: { pose, hash, style }, camera, ...told }: View3dProps): RefObject<HTMLDivElement> => {
  const place = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer>();
  const tell = useRef(told);
  tell.current = told;

  useLayoutEffect(() => {
    if (place.current === null) return undefined;
    try {
      viewer.current = create(place.current, {
        camera: resolveCamera(camera),
        gestures: 'turn',
        onTurn: (to) => tell.current.onTurn(to),
        onLost: () => tell.current.onFault('stopped'),
        // The first one is the empty room, drawn before the viewer is there.
        onDraw: () => { if (viewer.current !== undefined) tell.current.onDraw?.(viewer.current); },
      });
    } catch {
      // The one thing that can fail is the start of WebGL, and three.js has written the reason to the console.
      tell.current.onFault('not-started');
    }
    return (): void => viewer.current?.dispose();
  }, [create]);

  useLayoutEffect(() => {
    if (place.current === null) return;
    const { skeleton, options } = figureIn3d(view, paperOf(place.current));
    viewer.current?.show(skeleton, options);
  }, [create, hash ?? pose, style]);

  // Not after the next picture but at once: a finger that has gone on meanwhile must not be pulled back.
  useLayoutEffect(() => {
    if (viewer.current !== undefined && !isSameView(viewer.current.angles(), camera)) viewer.current.turnTo(resolveCamera(camera));
  });
  return place;
};

/**
 * The figure in 3D, in the place of the drawing. A finger that starts sideways turns it, one that starts upward or downward
 * scrolls the page. For the keyboard and a screen reader it is a slider around the figure: that is the one role whose value
 * is read out again with every key, and here the value is from where the figure is seen.
 */
export const View3d = (props: View3dProps): JSX.Element => {
  const { view, camera, onTurn, sideKey = false } = props;
  const place = useViewerIn(props);
  const turnByKey = (event: JSX.TargetedKeyboardEvent<HTMLDivElement>): void => {
    const to = nextTurn(event.key, camera);
    if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    onTurn(to);
  };
  return (
    <div class="figure figure-stage">
      <div
        ref={place}
        class="figure-drawing"
        role="slider"
        tabIndex={0}
        aria-label="Turn the figure with the arrow keys"
        aria-valuemin={-180}
        aria-valuemax={180}
        aria-valuenow={turnOf(camera)}
        aria-valuetext={`${figureWords({ ...view, camera }, 'beside')} ${turnWords(camera)}`}
        onKeyDown={turnByKey}
      />
      {sideKey && <SideKey picture={{ letters: undefined }} view={view} />}
    </div>
  );
};
