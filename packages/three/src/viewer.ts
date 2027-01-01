/**
 * The interactive 3D viewer, for browsers only: a figure on the ground that a finger turns, and picks and pulls if
 * the caller wants that. It keeps to the element it is given, and it draws only when there is something new to see.
 */
import { type Object3D, WebGLRenderer } from 'three';
import { type BoneId, type CameraAngles, carryAlong, type PicturePoint, type Skeleton, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import type { FigureSceneOptions } from './scene-options.js';
import { createFinger, type FingerOptions } from './viewer/finger.js';
import type { Pull } from './viewer/grip.js';
import type { PickTarget, ScreenPoint, View } from './viewer/pick.js';
import { placeInView, pointInView, type SeenIn } from './viewer/place.js';
import { createStage, type Stage } from './viewer/stage.js';
import { createSwipe } from './viewer/swipe.js';
import { createTurntable, type Turntable, type TurnOptions } from './viewer/turn.js';

export type { FingerOptions, PickTarget, Pull, TurnOptions };

export interface ViewerOptions extends TurnOptions, FingerOptions {
  /** The device took the graphics memory away, and the picture is gone. If it gives it back, the viewer draws again. */
  readonly onLost?: () => void;
  /** There is a new picture: the figure, the camera or the size is another. For what the caller lays over it with `placeOf`. */
  readonly onDraw?: () => void;
}

/** What is drawn besides the skeleton. */
export type FigureOptions = Pick<FigureSceneOptions, 'style' | 'engaged' | 'stretched' | 'props'>;

export interface Viewer {
  /** Show this figure in the place of the one before. The camera stays; only the first figure is centred. */
  readonly show: (skeleton: Skeleton, options: FigureOptions) => void;
  /** Move the camera so that this figure is in the middle, seen from the same side and as large as the one before. */
  readonly centreOn: (skeleton: Skeleton) => void;
  /** Colour one bone, or none. */
  readonly highlight: (bone: BoneId | null) => void;
  /** Where the camera stands, in whole degrees. */
  readonly angles: () => CameraAngles;
  readonly turnTo: (camera: CameraAngles) => void;
  /** Where a point of the shown figure is seen, in pixels from the top left corner of the mount. The point is as `solvePose` has it. */
  readonly placeOf: (point: Vec3) => PicturePoint;
  /** The point at a place of the picture, the other way round. A finger that keeps the depth pulls in the plane of the picture. */
  readonly pointAt: (place: PicturePoint) => Vec3;
  /** Fit the picture to the mount. The viewer does this itself whenever the mount changes its size. */
  readonly resize: () => void;
  readonly dispose: () => void;
}

interface Parts {
  readonly stage: Stage;
  readonly turntable: Turntable;
  readonly renderer: WebGLRenderer;
}

const createRenderer = (): WebGLRenderer => {
  const renderer = new WebGLRenderer({ antialias: true });
  // More than two pixels per point cost much and show nothing.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  return renderer;
};

const pointOf = (event: PointerEvent): ScreenPoint => ({ x: event.clientX, y: event.clientY });

/** Pass on what the first finger does to the figure. Any other finger belongs to the camera. */
const listenToFinger = ({ stage, turntable, renderer }: Parts, options: FingerOptions, signal: AbortSignal): void => {
  const { controls, camera, settle } = turntable;
  const canvas = renderer.domElement;
  const finger = createFinger(options);

  const viewOf = (figure: Object3D): View => {
    settle();
    return { rect: canvas.getBoundingClientRect(), camera, figure };
  };
  const press = (event: PointerEvent): void => {
    const shown = stage.shown();
    if (!event.isPrimary || shown === null) return;
    if (!finger.press(pointOf(event), viewOf(shown.figure), shown.skeleton)) return;
    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent): void => {
    const shown = stage.shown();
    const isHolding = !controls.enabled;
    if (isHolding && event.isPrimary && shown !== null) finger.move(pointOf(event), viewOf(shown.figure));
  };
  const letGo = (event: PointerEvent): void => {
    if (!event.isPrimary) return;
    controls.enabled = true;
    finger.letGo();
  };

  canvas.addEventListener('pointerdown', press, { signal });
  canvas.addEventListener('pointermove', move, { signal });
  canvas.addEventListener('pointerup', letGo, { signal });
  canvas.addEventListener('pointercancel', letGo, { signal });
};

/** The controls keep every touch to themselves. Here the browser scrolls and enlarges the page with some of them. */
const shareWithPage = (canvas: HTMLCanvasElement, signal: AbortSignal): void => {
  const swipe = createSwipe();
  canvas.style.touchAction = 'pan-y pinch-zoom';
  canvas.addEventListener('pointerdown', (event) => {
    if (event.isPrimary) swipe.press(pointOf(event));
  }, { signal });
  // The controls listen at the document, so what stops here never reaches them.
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' && !swipe.turns(pointOf(event))) event.stopPropagation();
  }, { signal });
};

interface Painter {
  readonly now: () => void;
  /** At the next frame, once, however often it is asked for before that. */
  readonly soon: () => void;
  readonly stop: () => void;
}

const createPainter = ({ stage, turntable, renderer }: Parts, onDraw: ViewerOptions['onDraw']): Painter => {
  let frame = 0;
  const now = (): void => {
    turntable.settle();
    renderer.render(stage.scene, turntable.camera);
    stage.drawn();
    onDraw?.();
  };
  const atFrame = (): void => {
    frame = 0;
    now();
  };
  return {
    now,
    soon: (): void => {
      if (frame === 0) frame = requestAnimationFrame(atFrame);
    },
    stop: () => cancelAnimationFrame(frame),
  };
};

/** Setting the size empties the canvas, so it is filled again at once and not a frame later. */
const fitter = (mount: HTMLElement, { turntable: { camera }, renderer }: Parts, painter: Painter) => (): void => {
  const { clientWidth, clientHeight } = mount;
  if (clientWidth === 0 || clientHeight === 0) return;
  renderer.setSize(clientWidth, clientHeight);
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
  painter.now();
};

/** Connect the parts to the page and to each other. Returns how to take them apart again. */
const connect = (mount: HTMLElement, parts: Parts, painter: Painter, options: ViewerOptions): (() => void) => {
  const { stage, turntable, renderer } = parts;
  const canvas = renderer.domElement;
  const listening = new AbortController();
  const { signal } = listening;
  mount.appendChild(canvas);
  // Before the camera controls, which must not turn the camera with a finger that holds a bone.
  listenToFinger(parts, options, signal);
  turntable.controls.connect(canvas);
  if (options.gestures === 'turn') shareWithPage(canvas, signal);
  // A glide sends a change with every step, so it asks for its own next frame until it rests.
  turntable.controls.addEventListener('change', painter.soon);
  // A phone takes the graphics memory away from a page in the background.
  canvas.addEventListener('webglcontextlost', () => options.onLost?.(), { signal });
  canvas.addEventListener('webglcontextrestored', painter.soon, { signal });
  return () => {
    listening.abort();
    painter.stop();
    turntable.controls.dispose();
    stage.dispose();
    renderer.dispose();
    // A browser keeps only a few contexts alive and frees one that is no longer used when it likes.
    renderer.forceContextLoss();
    canvas.remove();
  };
};

/** Calls `resize` now and with every other size of the mount, until the function it gives back is called. */
const watchSize = (mount: HTMLElement, resize: () => void): (() => void) => {
  const observer = new ResizeObserver(resize);
  observer.observe(mount);
  resize();
  return () => observer.disconnect();
};

/** The places of the picture. The figure is shown on the floor with its whole thickness, and its points are told as they were given. */
const placesIn = (mount: HTMLElement, { stage, turntable: { camera, settle } }: Parts): Pick<Viewer, 'placeOf' | 'pointAt'> => {
  const seen = (): SeenIn => {
    settle();
    return { size: { width: mount.clientWidth, height: mount.clientHeight }, camera };
  };
  const inRoom = (point: Vec3): Vec3 => {
    const shown = stage.shown();
    return shown === null ? point : carryAlong(point, shown.given, shown.skeleton);
  };
  const asGiven = (point: Vec3): Vec3 => {
    const shown = stage.shown();
    return shown === null ? point : carryAlong(point, shown.skeleton, shown.given);
  };
  return {
    placeOf: (point) => placeInView(inRoom(point), seen()),
    pointAt: (place) => asGiven(pointInView(place, seen())),
  };
};

/** Put a viewer into `mount`, which has to have a size of its own. */
export const createViewer = (mount: HTMLElement, options: ViewerOptions): Viewer => {
  const parts: Parts = { stage: createStage(), turntable: createTurntable(options), renderer: createRenderer() };
  const { stage, turntable } = parts;
  const painter = createPainter(parts, options.onDraw);
  const disconnect = connect(mount, parts, painter, options);
  const resize = fitter(mount, parts, painter);
  const unwatch = watchSize(mount, resize);

  const handles = options.onPick !== undefined || options.onDrag !== undefined;
  const thenDraw = <A extends unknown[]>(change: (...args: A) => void) => (...args: A): void => {
    change(...args);
    painter.soon();
  };
  return {
    show: thenDraw((skeleton: Skeleton, figure: FigureOptions): void => {
      (stage.shown() === null ? turntable.centreOn : turntable.makeRoomFor)(skeleton);
      stage.show(skeleton, { ...figure, handles });
    }),
    centreOn: thenDraw(turntable.centreOn),
    highlight: thenDraw(stage.highlight),
    turnTo: thenDraw(turntable.turnTo),
    angles: turntable.angles,
    ...placesIn(mount, parts),
    resize,
    dispose: (): void => {
      unwatch();
      disconnect();
    },
  };
};
