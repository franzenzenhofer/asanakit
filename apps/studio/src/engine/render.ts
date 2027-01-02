/** The one way from a pose to a figure on the screen. The engine draws it; nothing here changes how it looks. */
import {
  poseOfStep, projectLandmarks, renderSvg, resolveCamera, solvePose, STYLES,
  type BodySide, type CameraInput, type ContentHash, type PoseSpec, type RenderOptions, type Stand, type StyleId, type StyleOverride,
} from '@franzenzenhofer/asanakit-engine';
import { createCache } from './cache.js';
import { contentOf, heightOf, inTurnOf, reachOf, standFilling, standIn, standLarge, standOnLine, togetherOf, type Content, type PlacedContent, type Size } from './frame.js';
import { sideLetters, type SideLetters } from './side-letters.js';

export type { Size, StyleId };
export { STYLE_IDS } from '@franzenzenhofer/asanakit-engine';

/** A pose, and how somebody wants to see it. */
export interface FigureView {
  readonly pose: PoseSpec;
  /**
   * The content hash of exactly this pose. The object store and the library have it. A pose that is being changed has none
   * yet: its picture is drawn and not kept, because nobody asks for that moment of a pull again.
   */
  readonly hash?: ContentHash;
  /** Without it the camera of the pose. Either is meant for the side the pose shows, and goes to the other side with it. */
  readonly camera?: CameraInput;
  readonly style?: StyleId;
  /** The side to practise. The pose is mirrored when it shows the other one; `hash` stays that of `pose`. */
  readonly side?: BodySide;
  /** `page`: the page draws the ground, so the figure has none of its own. One that is seen from above keeps its mat, see `looksAlongFloor`. */
  readonly ground?: 'page';
}

/** One that can be drawn. Nobody here puts a style in the place of one that is missing. */
export interface StyledView extends FigureView {
  readonly style: StyleId;
}

export interface FigurePicture {
  readonly svg: string;
  readonly letters: SideLetters | undefined;
}

/** The thinnest pen, in pixels: `--bone-min` of the design. */
export const THINNEST_PEN = 1;

/**
 * Pictures of the whole library are 2.5 million letters, in its longest style 3.8 million. This is room for two such sets,
 * which a browser keeps in 8 MB, so going back to the library or to the style before draws nothing again.
 */
const CACHE_ROOM = 8_000_000;

const cache = createCache<FigurePicture>(CACHE_ROOM, ({ svg }) => svg.length);

/** What is paper in the style is the page here. The figure keeps every colour of its style. */
const PAGE = 'var(--paper)';

/** The pen of the style, but never thinner than a line can be. `scale` is one body height in pixels. */
const penAt = (styleId: StyleId, scale: number): StyleOverride => {
  const { background, figure, head, props } = STYLES[styleId];
  const pen = (width: number): number => Math.max(width, THINNEST_PEN / scale);
  return {
    background: PAGE,
    figure: { strokeWidth: pen(figure.strokeWidth) },
    head: { strokeWidth: pen(head.strokeWidth), fill: head.fill === background ? PAGE : head.fill },
    props: { strokeWidth: pen(props.strokeWidth) },
  };
};

/** The pose as it is seen: on the side that is asked for, from the camera of that side. As the engine does it for a step of a sheet. */
export const seenPose = ({ pose, camera, side }: Pick<FigureView, 'pose' | 'camera' | 'side'>): PoseSpec =>
  poseOfStep(pose, { side: side ?? 'none', camera: camera === undefined ? undefined : resolveCamera(camera) });

interface Seen {
  readonly pose: PoseSpec;
  readonly options: Required<Pick<RenderOptions, 'skeleton' | 'style'>> & { readonly camera: ReturnType<typeof resolveCamera> };
}

/** What a pose lies or stands on is a line, seen from eye level: the floor itself, or a mat on it. */
const FLOORS: ReadonlySet<string> = new Set(['ground', 'mat']);

/** Only then the floor is a line. From above it is an area, and a body on it would seem to stand on a line below it. */
export const looksAlongFloor = ({ pose, camera = pose.camera }: Pick<FigureView, 'pose' | 'camera'>): boolean => resolveCamera(camera).elevation <= 0;

/** The page draws the floor where it is a line. */
const onPage = (pose: PoseSpec): PoseSpec =>
  (looksAlongFloor({ pose }) ? { ...pose, props: pose.props.filter(({ type }) => !FLOORS.has(type)) } : pose);

const seenAs = (view: StyledView): Seen => {
  const { style, ground } = view;
  const seen = seenPose(view);
  const pose = ground === 'page' ? onPage(seen) : seen;
  return { pose, options: { skeleton: solvePose(pose), style, camera: resolveCamera(pose.camera) } };
};

const contentIn = ({ pose, options }: Seen): PlacedContent => contentOf(pose, options);

/** The figures that this one is compared with. */
export interface Company<View extends FigureView = StyledView> {
  /** In places of the same size next to it: all of them get one scale and one floor. */
  readonly beside?: readonly View[] | undefined;
  /** In the same place, one after the other: what is alike in them stays where it is. */
  readonly inTurnWith?: View | undefined;
  /** The room that somebody holds, whatever the pose does: then nothing is fitted, and the picture keeps its scale and its place. */
  readonly room?: PlacedContent | undefined;
  /** With a floor that runs to the edges: `middle` for the one figure of a screen, as large as its place allows, `floor` for one of many tiles, larger than its neighbours if it is low. */
  readonly fills?: 'middle' | 'floor' | undefined;
}

/** The floor is left out where it is a line, because that may be wider than the place. */
const standAlone = ({ pose, options }: Seen, size: Size, fills: 'middle' | 'floor'): Stand => (fills === 'middle' ? standFilling : standLarge)(size, contentOf(onPage(pose), options));

const roomFor = (seen: Seen, { beside = [], inTurnWith, room }: Company): Content & Partial<PlacedContent> => {
  if (room !== undefined) return room;
  if (inTurnWith === undefined) return togetherOf([seen, ...beside.map(seenAs)].map(contentIn));
  return inTurnOf([seen, seenAs(inTurnWith)].map(contentIn));
};

/** How high it is in the picture, in body heights from the lowest point to the highest. */
export const riseOnPage = (view: StyledView): number => heightOf(contentIn(seenAs({ ...view, ground: 'page' })));

const standBeside = (seen: Seen, size: Size, { ground, ...company }: Company & { readonly ground: FigureView['ground'] }): Stand => {
  const room = roomFor(seen, company);
  const isAlone = company.room === undefined && company.inTurnWith === undefined;
  return ground === 'page' ? standOnLine(size, room, isAlone ? contentIn(seen) : room) : standIn(size, room);
};

/** What the engine is asked for: the pose as it is seen, and where and how it is drawn. For reading a picture as well as for drawing it. */
export const pictureOf = (view: StyledView, size: Size, company: Company): { readonly pose: PoseSpec; readonly options: RenderOptions & { readonly stand: Stand } } => {
  const seen = seenAs(view);
  const { pose, options: { style } } = seen;
  const stand = company.fills !== undefined ? standAlone(seen, size, company.fills) : standBeside(seen, size, { ...company, ground: view.ground });
  return { pose, options: { ...seen.options, ...size, stand, background: 'none', styleOverride: penAt(style, stand.scale) } };
};

/**
 * The room for a figure that somebody pulls, and for the one it takes turns with: all of both, and as far as their hands and feet
 * reach. Without that an arm that goes up would leave the picture before it is stretched.
 */
export const roomToPull = (view: StyledView, inTurnWith?: StyledView): PlacedContent =>
  inTurnOf([view, ...(inTurnWith === undefined ? [] : [inTurnWith])].map(seenAs).flatMap((seen) => [contentIn(seen), ...reachOf(seen.pose, seen.options)]));

const drawFigure = (view: StyledView, size: Size, company: Company): FigurePicture => {
  const { pose, options } = pictureOf(view, size, company);
  return { svg: renderSvg(pose, options), letters: sideLetters(projectLandmarks(pose, options), options.stand.scale) };
};

/** Everything a picture depends on besides its pose, as text. */
export const lookOf = ({ pose, camera = pose.camera, style, side = pose.shows, ground }: StyledView, size: Size): string => {
  const { azimuth, elevation, roll } = resolveCamera(camera);
  return [azimuth, elevation, roll, style, side, ground ?? 'own', size.width, size.height].join(' ');
};

/** Kept as long as every pose in it has a hash and nobody holds the room. */
export const figurePicture = (view: StyledView, size: Size, company: Company = {}): FigurePicture => {
  const { beside = [], inTurnWith, fills = 'not' } = company;
  const all = [view, ...beside, ...(inTurnWith === undefined ? [] : [inTurnWith])];
  if (company.room !== undefined || all.some(({ hash }) => hash === undefined)) return drawFigure(view, size, company);
  const looks = all.map((one) => `${one.hash} ${lookOf(one, size)}`);
  return cache.get([inTurnWith === undefined ? 'beside' : 'in turn', fills, ...looks].join(' | '), () => drawFigure(view, size, company));
};
