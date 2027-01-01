# What @franzenzenhofer/asanakit-three exports

Written by `npm run api:update` from the types. Do not edit.

## @franzenzenhofer/asanakit-three

4 values, 5 types

```ts
const buildShowcaseHtml: (entries: readonly ShowcaseEntry[], options: ShowcasePageOptions) => string;
const buildViewerHtml: (skeleton: Skeleton, options: ViewerPageOptions) => string;
const exportGlb: (skeleton: Skeleton, options?: FigureSceneOptions) => Promise<Uint8Array<ArrayBuffer>>;
const exportGltf: (skeleton: Skeleton, options?: FigureSceneOptions) => Promise<string>;
interface FigureSceneOptions {
    readonly style?: Style;
    readonly handles?: boolean;
    readonly engaged?: readonly MuscleEntry[];
    readonly stretched?: readonly MuscleEntry[];
    readonly props?: readonly Prop[];
}
interface PageOptions {
    readonly bundle: string;
    readonly style?: StyleId;
}
interface ShowcaseEntry {
    readonly pose: PoseSpec;
    readonly skeleton: Skeleton;
}
interface ShowcasePageOptions extends PageOptions {
    readonly title?: string;
    readonly camera?: CameraAngles;
}
interface ViewerPageOptions extends PageOptions {
    readonly title: string;
    readonly subtitle?: string | undefined;
    readonly camera: CameraAngles;
    readonly engaged?: readonly MuscleEntry[];
    readonly stretched?: readonly MuscleEntry[];
    readonly props?: readonly Prop[];
}
```

## @franzenzenhofer/asanakit-three/viewer

1 value, 7 types

```ts
const createViewer: (mount: HTMLElement, options: ViewerOptions) => Viewer;
type FigureOptions = Pick<FigureSceneOptions, 'style' | 'engaged' | 'stretched' | 'props'>;
interface FingerOptions {
    readonly onPick?: (target: PickTarget | null) => void;
    readonly onDrag?: (pull: Pull) => void;
    readonly onDragEnd?: () => void;
}
interface PickTarget {
    readonly bone: BoneId;
    readonly joint: LandmarkId | null;
}
interface Pull extends PickTarget {
    readonly pivot: Vec3;
    readonly target: Vec3;
}
interface TurnOptions {
    readonly camera: CameraAngles;
    readonly afterTurn?: 'glide' | 'stop';
    readonly gestures?: 'all' | 'turn';
    readonly onTurn?: (camera: CameraAngles) => void;
    readonly onTurnEnd?: () => void;
}
interface Viewer {
    readonly show: (skeleton: Skeleton, options: FigureOptions) => void;
    readonly centreOn: (skeleton: Skeleton) => void;
    readonly highlight: (bone: BoneId | null) => void;
    readonly angles: () => CameraAngles;
    readonly turnTo: (camera: CameraAngles) => void;
    readonly placeOf: (point: Vec3) => PicturePoint;
    readonly pointAt: (place: PicturePoint) => Vec3;
    readonly resize: () => void;
    readonly dispose: () => void;
}
interface ViewerOptions extends TurnOptions, FingerOptions {
    readonly onLost?: () => void;
    readonly onDraw?: () => void;
}
```

## @franzenzenhofer/asanakit-three/node

2 values, 0 types

```ts
const exportGlb: (skeleton: Skeleton, options?: FigureSceneOptions) => Promise<Uint8Array<ArrayBuffer>>;
const exportGltf: (skeleton: Skeleton, options?: FigureSceneOptions) => Promise<string>;
```

## @franzenzenhofer/asanakit-three/viewer.bundle.js

Files, not a module: ./dist/viewer.bundle.js
