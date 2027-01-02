# What @franzenzenhofer/asanakit-engine exports

Written by `npm run api:update` from the types. Do not edit.

## @franzenzenhofer/asanakit-engine

171 values, 194 types

```ts
const BODY_SIDES: readonly [
    "left",
    "right"
];
const BONE_IDS: readonly [
    "pelvis",
    "spine",
    "thorax",
    "neck",
    "head",
    "clavicleL",
    "upperArmL",
    "forearmL",
    "handL",
    "clavicleR",
    "upperArmR",
    "forearmR",
    "handR",
    "hipL",
    "thighL",
    "shinL",
    "footL",
    "hipR",
    "thighR",
    "shinR",
    "footR"
];
const BREATHS: readonly [
    "inhale",
    "exhale",
    "hold",
    "free"
];
const CAMERA_PRESETS: {
    readonly front: {
        readonly azimuth: 0;
        readonly elevation: 0;
        readonly roll: 0;
    };
    readonly back: {
        readonly azimuth: 180;
        readonly elevation: 0;
        readonly roll: 0;
    };
    readonly left: {
        readonly azimuth: number;
        readonly elevation: 0;
        readonly roll: 0;
    };
    readonly right: {
        readonly azimuth: number;
        readonly elevation: 0;
        readonly roll: 0;
    };
    readonly side: {
        readonly azimuth: number;
        readonly elevation: 0;
        readonly roll: 0;
    };
    readonly 'three-quarter': {
        readonly azimuth: -45;
        readonly elevation: 10;
        readonly roll: 0;
    };
    readonly top: {
        readonly azimuth: 0;
        readonly elevation: 90;
        readonly roll: 0;
    };
    readonly bottom: {
        readonly azimuth: 0;
        readonly elevation: -90;
        readonly roll: 0;
    };
};
const CAMERA_PRESET_IDS: readonly CameraPresetId[];
const DEFAULT_STYLE_ID: StyleId;
const DOCUMENT_KINDS: readonly DocumentKind[];
const DRISHTIS: {
    readonly nasagra: "tip of the nose";
    readonly bhrumadhya: "between the eyebrows";
    readonly nabhi: "navel";
    readonly 'angustha-madhya': "thumbs";
    readonly hastagra: "hand";
    readonly padayoragra: "toes";
    readonly parsva: "far to the side";
    readonly urdhva: "up";
};
const DRISHTI_IDS: readonly DrishtiId[];
const FAR_OUTSIDE_DEG = 10;
const FONT: {
    readonly family: string;
    readonly cssFamily: string;
    readonly faces: readonly FontFace[];
};
const FORMAT_VERSION = 4;
class FormatError extends Error {
    readonly file: string;
    readonly problems: readonly Problem[];
    constructor(file: string, problems: readonly Problem[]);
}
const HEAD_RADII: {
    readonly side: 0.046;
    readonly up: 0.062;
    readonly front: 0.0495;
};
const HEEL: Vec3;
const ISSUE_CODES: readonly [
    "joint-range",
    "joint-cannot",
    "leg-turned-out",
    "cervical-rotation",
    "cervical-bend",
    "below-ground",
    "no-ground-contact",
    "contact-off-ground",
    "expect-false",
    "expect-order",
    "side-missing",
    "side-needless"
];
const JOINT_AXES: readonly [
    "flex",
    "extend",
    "abduct",
    "adduct",
    "twist",
    "externalRotation",
    "internalRotation"
];
const KEYPOINT_FORMATS: readonly [
    "mediapipe33",
    "coco17"
];
const LANDMARK_IDS: readonly [
    "hipCenter",
    "waist",
    "chest",
    "neckBase",
    "headCenter",
    "headTop",
    "shoulderL",
    "elbowL",
    "wristL",
    "handTipL",
    "shoulderR",
    "elbowR",
    "wristR",
    "handTipR",
    "hipJointL",
    "kneeL",
    "ankleL",
    "toeL",
    "hipJointR",
    "kneeR",
    "ankleR",
    "toeR"
];
const LIMB_RADII: Readonly<Partial<Record<BoneId, EndRadii>>>;
const MOST_TURNED_OUT = 115;
const MUSCLES: Record<MuscleId, MuscleDef>;
const MUSCLE_ENTRIES: readonly MuscleEntry[];
const MUSCLE_IDS: readonly [
    "deltoid",
    "rotatorCuff",
    "biceps",
    "triceps",
    "forearmFlexors",
    "pectoralis",
    "latissimus",
    "trapezius",
    "serratus",
    "erectorSpinae",
    "rectusAbdominis",
    "obliques",
    "gluteus",
    "hipFlexors",
    "quadriceps",
    "hamstrings",
    "adductors",
    "gastrocnemius",
    "tibialisAnterior"
];
const ORIENTATIONS: readonly [
    "portrait",
    "landscape"
];
const PAPERS: {
    readonly a4: {
        readonly id: "a4";
        readonly widthMm: 210;
        readonly heightMm: 297;
    };
    readonly letter: {
        readonly id: "letter";
        readonly widthMm: 215.9;
        readonly heightMm: 279.4;
    };
};
const PAPER_IDS: readonly PaperId[];
const RECOMMENDED_FAMILIES: readonly [
    "standing",
    "forward-fold",
    "seated",
    "twist",
    "backbend",
    "core",
    "arm-support",
    "arm-balance",
    "inversion",
    "supine",
    "restorative",
    "transition"
];
const RECOMMENDED_TAGS: {
    readonly balance: "balances on one leg, the sit bones, the hands or the head";
    readonly bind: "a hand goes behind the back and holds the other hand, an arm or a foot";
    readonly 'cat-cow': "one half of the exercise that goes back and forth between the cat and the cow";
    readonly 'hip-opener': "turns or spreads a thigh far out, or stretches the front of a hip";
    readonly kneeling: "rests on one knee or both";
    readonly lunge: "one knee deeply bent, the other leg long";
    readonly meditation: "a seat to stay in with a straight spine";
    readonly prone: "lies on the front of the body";
    readonly resting: "a pose to rest in, besides the family restorative";
    readonly 'shoulder-opener': "takes the arms far up or behind the back";
    readonly 'side-bend': "bends the trunk to one side";
    readonly split: "the legs go apart to the front and to the back";
    readonly squat: "both knees deeply bent, on the feet";
};
const RELATION_IDS: readonly [
    "touch",
    "apart",
    "onFloor",
    "offFloor",
    "level",
    "stacked",
    "straight",
    "bent",
    "twist",
    "faces",
    "forward",
    "backward",
    "leftward",
    "rightward"
];
const RELATION_LIMITS: Readonly<Record<RelationId, RelationLimit | undefined>>;
const ROM: Record<BoneId, BoneRom>;
const STEP_SIDES: readonly [
    "left",
    "right",
    "both",
    "none"
];
const STYLES: Readonly<Record<StyleId, Style>>;
const STYLE_IDS: readonly StyleId[];
const STYLE_NAMES: {
    readonly stick: "Hand-drawn";
    readonly blueprint: "Ruled";
    readonly outline: "Outline";
    readonly solid: "Solid";
    readonly anatomy: "Anatomy";
};
const addProp: (pose: PoseSpecInput, type: BodyProp) => PoseSpecInput | null;
const addSection: (sheet: SheetSpecInput, name: string, index?: number) => SheetSpecInput;
const addStep: (sheet: SheetSpecInput, section: number, step: SheetStep, index?: number) => SheetSpecInput;
const adjustJoint: (pose: PoseSpecInput, bone: BoneId, channel: Channel | AimChannel, delta: number) => PoseSpecInput;
const applyVariation: (base: PoseSpecInput, variation: VariationSpec) => PoseSpecInput;
const blankPose: () => PoseSpecInput;
const blankSheet: () => SheetSpecInput;
const bodyPieces: (skeleton: Skeleton) => BodyPiece[];
const bodyPoint: (bone: BoneSegment, [x, y, z]: Vec3, scale: number) => Vec3;
const boneEndingAt: (landmark: LandmarkId) => BoneId | null;
const boneModeOf: (pose: PoseSpecInput, bone: BoneId) => BoneMode;
const borrowRegion: (pose: PoseSpecInput, donor: PoseSpecInput, region: BodyRegion) => PoseSpecInput;
const buildPrintableHtml: (pages: readonly string[], paper: PaperSpec, title: string) => string;
const buildWholeLibrary: (files: readonly LibraryFile[], name: string) => BuiltLibrary;
const canonicalPose: (pose: PoseSpecInput) => string;
const carriedPoses: ({ poses }: Pick<SheetSpecInput, "poses">) => PoseFinder;
const carryAlong: (point: Vec3, from: Skeleton, to: Skeleton) => Vec3;
const channelsOf: (bone: BoneId) => readonly Channel[];
const closestNames: <P extends SearchablePose>(query: string, poses: readonly P[]) => readonly CloseName<P>[];
const completePose: (pose: PoseSpecInput) => PoseSpec;
const completeSheet: (sheet: SheetSpecInput) => SheetSpec;
const contentHash: (document: PoseSpecInput | SheetSpecInput | CollectionSpecInput) => Promise<ContentHash>;
const counterpart: (bone: BoneId) => BoneId | null;
const counterposeProblems: (pose: PoseSpec, find: PoseFinder, locate?: Locate) => Problem[];
const defaultProp: (type: PropType) => Prop;
const diffPoses: (a: PoseSpec, b: PoseSpec) => PoseDifference[];
const diffSheets: (a: SheetSpecInput, b: SheetSpecInput, atHand?: readonly PoseSpec[]) => Promise<SheetDifference[]>;
const distinctPoses: (steps: readonly ExpandedStep[]) => PoseSpec[];
const dragLandmark: (pose: PoseSpecInput, landmark: DragLandmark, target: Vec3, { planted, start, bothSides, maxTurn }?: DragOptions) => PoseSpecInput;
const drawnLandmarks: (pose: PoseSpec, options?: RenderOptions) => Record<LandmarkId, PicturePoint>;
const duplicateStep: (sheet: SheetSpecInput, place: StepPlace) => SheetSpecInput;
const duplicateSteps: (sheet: SheetSpecInput, places: readonly StepPlace[]) => SheetSpecInput;
const expandSheet: (sheet: SheetSpec) => ExpandedStep[];
const extractVariation: (base: PoseSpecInput, pose: PoseSpecInput) => VariationSpec;
const figureSolids: (skeleton: Skeleton, style: Style) => FigureSolid[];
const fork: <Document extends PoseSpecInput | SheetSpecInput | CollectionSpecInput>(document: Document, newId: string) => Promise<Document>;
const forkVariation: (variation: VariationSpec, newId: string, base: PoseSpecInput) => Promise<VariationSpec>;
const headFrame: (skeleton: Skeleton) => HeadFrame;
const idInSheet: (sheet: SheetSpecInput, picked: PoseSpec) => string | undefined;
const insertSections: (target: SheetSpecInput, source: SheetSpecInput, choice: "all" | readonly ChosenSection[], { at, atHand }: InsertPosition) => Promise<SheetSpecInput>;
const interpolatePose: (a: PoseSpec, b: PoseSpec, t: number) => PoseSpec;
const isCameraPresetId: (value: string) => value is CameraPresetId;
const isDocumentFile: (text: string) => boolean;
const isDocumentText: (text: string) => boolean;
const isHinge: (bone: BoneId) => boolean;
const isLibraryFile: (path: string) => boolean;
const isPin: (entry: PoseEntryInput) => entry is PosePin;
const isStyleId: (value: string) => value is StyleId;
const isSymmetric: (pose: PoseSpec, rig?: Rig) => boolean;
const isVariation: (pose: object) => pose is VariationSpec;
const jointAngle: (pose: PoseSpecInput, bone: BoneId, channel: Channel) => JointAngle;
const jointName: (bone: BoneId, channel: Channel) => string;
const jointsOfBone: (bone: BoneId, rig?: Rig) => {
    readonly base: LandmarkId | null;
    readonly tip: LandmarkId | null;
};
const jsonSchema: (kind: DocumentKind) => Record<string, unknown>;
const layoutGrid: (figures: readonly (PoseSpec | ExpandedStep)[], options: GridOptions, skeletons?: readonly Skeleton[]) => PagedLayout;
const layoutSheet: (sheet: SheetSpec, skeletons?: readonly Skeleton[]) => SheetLayout;
const libraryListing: ({ poses, sheets }: Library) => LibraryListing;
const limitJoint: (pose: PoseSpecInput, bone: BoneId) => PoseFix;
const lowestHeight: (ellipsoids: readonly Ellipsoid[]) => number;
const lowestPoint: (skeleton: Skeleton) => number;
const lowestPointOf: (skeleton: Skeleton, landmark: LandmarkId) => number;
const mirrorPose: <Pose extends PoseSpecInput>(pose: Pose) => Pose;
const missingVersions: (sheet: SheetSpecInput, library: PoseLibrary) => Promise<ExactPin[]>;
const moveSection: (sheet: SheetSpecInput, from: number, to: number) => SheetSpecInput;
const moveSkeleton: (skeleton: Skeleton, rotation: Quat, shift: Vec3) => Skeleton;
const moveStep: (sheet: SheetSpecInput, from: StepPlace, to: StepPlace) => SheetSpecInput;
const moveSteps: (sheet: SheetSpecInput, places: readonly StepPlace[], to: StepPlace) => SheetSpecInput;
const muscleAndSide: (entry: MuscleEntry) => MuscleOnSide;
const muscleEntry: (muscle: MuscleId, side: MuscleSide) => MuscleEntry;
const muscleName: (entry: MuscleEntry) => string;
const muscleSheets: (skeleton: Skeleton, style: Style, work: MuscleWork, over?: Over) => MuscleSheet[];
const namedSides: (list: readonly MuscleEntry[], muscle: MuscleId) => readonly BodySide[];
const outdatedPins: (sheet: SheetSpecInput, library: PoseLibrary) => Promise<OutdatedPin[]>;
const packSheet: <Sheet extends SheetSpecInput>(sheet: Sheet, packing: Packing, library: PoseLibrary, own?: readonly PoseSpec[]) => Promise<Sheet>;
const parseAnyPose: (text: string, file?: string) => AnyPose;
const parseAuthoredPose: (text: string, file?: string) => PoseSpecInput;
const parseAuthoredSheet: (text: string, file?: string) => SheetSpecInput;
const parseDocument: <Kind extends DocumentKind = DocumentKind>(text: string, name: string, wanted?: readonly Kind[]) => DocumentOf<Kind>;
const parsePose: (text: string, file?: string) => PoseSpec;
const parseSheet: (text: string, file?: string) => SheetSpec;
const pictureBounds: (pose: PoseSpec, options?: RenderOptions) => Bounds;
const placeBeside: (sheet: SheetSpecInput, from: StepPlace, direction: "up" | "down") => StepPlace | undefined;
const placeGroupBeside: (sheet: SheetSpecInput, places: readonly StepPlace[], direction: 
    | "up"
    | "down") => StepPlace | undefined;
const placePose: (sheet: SheetSpecInput, picked: PoseSpec) => {
    readonly sheet: SheetSpecInput;
    readonly id: string;
};
const placePoseEntry: (sheet: SheetSpecInput, pose: PoseEntryInput, atHand?: readonly PoseSpec[]) => Promise<PlacedEntry>;
const placesIn: (text: string) => Locate;
const poseFinder: <Pose = PoseSpec>({ own, library }: PoseSources<Pose>) => PoseFinder<Pose>;
const poseOfStep: (pose: PoseSpec, { side, camera }: DrawnStep) => PoseSpec;
const projectLandmarks: (pose: PoseSpec, options?: RenderOptions) => Record<LandmarkId, PicturePoint>;
const propShapes: (prop: Prop, skeleton: Skeleton) => PropShapes;
const rangeAt: (bone: BoneId, channel: Channel, flex: number) => Range | undefined;
const reachContact: (pose: PoseSpecInput, landmark: LandmarkId) => PoseFix;
const readBundle: (text: string) => Promise<Bundle>;
const readJoint: (value: JointValueInput) => JointRotation;
const readLibrary: (files: readonly LibraryFile[], name: string) => Promise<BuiltLibrary>;
const reduce: (pose: PoseSpecInput, action: EditorAction, sides?: Sides) => PoseSpecInput;
const removeProp: (pose: PoseSpecInput, type: BodyProp) => PoseSpecInput;
const removeSection: (sheet: SheetSpecInput, index: number) => SheetSpecInput;
const removeStep: (sheet: SheetSpecInput, { section, step }: StepPlace) => SheetSpecInput;
const removeSteps: (sheet: SheetSpecInput, places: readonly StepPlace[]) => SheetSpecInput;
const renameSection: (sheet: SheetSpecInput, index: number, name: string) => SheetSpecInput;
const renderSheetPages: (layout: PagedLayout) => string[];
const renderSvg: (pose: PoseSpec, options?: RenderOptions) => string;
const repeatSection: (sheet: SheetSpecInput, index: number, repeat: number) => SheetSpecInput;
const replaceStep: (sheet: SheetSpecInput, place: StepPlace, step: SheetStep) => SheetSpecInput;
const requireCharacters: (texts: readonly string[]) => void;
const resolveCamera: (input?: CameraInput) => CameraAngles;
const resolveSheet: <Sheet extends SheetSpecInput>(sheet: Sheet, library: PoseLibrary, from?: ReadFrom) => Promise<ResolvedSheet<Sheet>>;
const resolveVariation: (variation: VariationSpec, { own, library, versions }: BaseSources, from?: ReadFrom) => Promise<PoseSpec>;
const roomToFigure: (figure: FigureInput, way: Vec3) => Vec3;
const rotationTo: (from: Vec3, to: Vec3) => Quat;
const samePose: (a: PoseSpecInput, b: PoseSpecInput) => boolean;
const searchPoses: <P extends SearchablePose>(query: string, poses: readonly P[]) => readonly P[];
const serializeDocument: (document: AnyDocumentInput) => string;
const serializePose: (pose: PoseSpecInput | VariationSpec) => string;
const serializeSheet: (sheet: SheetSpecInput) => string;
const setInPicture: (skeleton: Skeleton, style: Style, grounds: Grounds) => Skeleton;
const setOnFloor: (skeleton: Skeleton, style: Style) => Skeleton;
const setPins: <Sheet extends SheetSpecInput>(sheet: Sheet, changes: readonly PoseChange[]) => Promise<Sheet>;
const sidelessSteps: (sections: readonly NamedSteps[], find: PoseFinder) => SidelessStep[];
const solvePose: (pose: PoseSpec, rig?: Rig) => Skeleton;
const stepAt: (sheet: SheetSpecInput, { section, step }: StepPlace) => SheetStep;
const stripsOf: (muscle: MuscleDef, skeleton: Skeleton, side?: MuscleSide) => Strip[];
const swapPose: (sheet: SheetSpecInput, steps: readonly StepPlace[], pose: PoseEntryInput, atHand?: readonly PoseSpec[]) => Promise<SheetSpecInput>;
const termFor: (bone: BoneId, channel: Channel, value: number) => string | null;
const textOfFile: (bytes: Uint8Array, name: string) => string;
const toKeypoints: (skeleton: Skeleton, format: KeypointFormat, options?: KeypointOptions) => KeypointSet;
const touchPoint: (ellipsoids: readonly Ellipsoid[], direction: Vec3) => Vec3;
const touchingOf: (skeleton: Skeleton, landmarks: readonly LandmarkId[]) => readonly LandmarkId[];
const turnJoint: (pose: PoseSpecInput, bone: BoneId, channel: Channel, { by, bothSides }: JointTurn) => PoseSpecInput;
const uniqueId: (base: string, taken: ReadonlySet<string>) => string;
const unproject: ({ x, y, depth }: PicturePoint, pose: PoseSpec, options?: RenderOptions) => Vec3;
const usedPoseIds: ({ sections }: Pick<SheetSpecInput, "sections">) => string[];
const validatePose: (pose: PoseSpec, rig?: Rig) => Issue[];
const writeBundle: (documents: readonly AnyDocumentInput[]) => string;
type AimChannel = 'azimuth' | 'elevation' | 'twist';
type Allowed = {
    readonly what: 'number';
    readonly whole: boolean;
    readonly min?: number;
    readonly max?: number;
} | {
    readonly what: 'text';
    readonly mayBeEmpty: boolean;
} | {
    readonly what: 'id';
} | {
    readonly what: 'hash';
} | {
    readonly what: 'date';
} | {
    readonly what: 'true-or-false';
} | {
    readonly what: 'words';
    readonly words: readonly string[];
} | {
    readonly what: 'list';
    readonly of: Allowed;
    readonly count?: number;
} | {
    readonly what: 'numbers';
    readonly count: number;
} | {
    readonly what: 'map';
    readonly keys: readonly string[];
} | {
    readonly what: 'typed-map';
    readonly types: readonly string[];
} | {
    readonly what: 'either';
    readonly options: readonly Allowed[];
};
interface AngleData {
    readonly bone: BoneId;
    readonly side: Side;
    readonly channel: Channel;
    readonly measured: number;
    readonly limit: number;
    readonly beyond: number;
}
type AnyDocument = AnyPose | SheetSpec | CollectionSpec | BackupSpec;
type AnyDocumentInput = PoseSpecInput | VariationSpec | SheetSpecInput | CollectionSpecInput | BackupSpecInput;
type AnyPose = PoseSpec | VariationSpec;
interface AsymmetryData {
    readonly landmark: LandmarkId;
    readonly side: Side;
    readonly distance: number;
}
type BackupSpec = {
    date: string;
    items: {
        kind: "collection" | "pose" | "sheet";
        id: string;
        hash: `sha256:${string}`;
        earlier: `sha256:${string}`[];
    }[];
    asanakit: 4;
    kind: "backup";
};
type BackupSpecInput = {
    date: string;
    items: {
        kind: "collection" | "pose" | "sheet";
        id: string;
        hash: `sha256:${string}`;
        earlier?: `sha256:${string}`[] | undefined;
    }[];
    asanakit: 4;
    kind: "backup";
};
interface BaseSources extends PoseSources<AnyPose> {
    readonly versions?: readonly PoseSpec[];
}
interface BodyPiece {
    readonly bone: BoneId;
    readonly ellipsoids: readonly Ellipsoid[];
}
type BodyProp = Exclude<PropType, 'mat' | 'ground'>;
type BodyRegion = 'arms' | 'legs' | 'upper-body' | 'head';
type BodySide = (typeof BODY_SIDES)[number];
type BoneBase = 'pelvis' | 'spine' | 'thorax' | 'neck' | 'head' | 'clavicle' | 'upperArm' | 'forearm' | 'hand' | 'hip' | 'thigh' | 'shin' | 'foot';
interface BoneDef {
    readonly id: BoneId;
    readonly parent: BoneId | null;
    readonly attach: 'start' | 'end';
    readonly length: number;
    readonly dir: Vec3;
    readonly flexAxis: Vec3;
    readonly abductAxis: Vec3;
    readonly twistAxis: Vec3;
    readonly side: Side;
    readonly group: BoneGroup;
}
type BoneGroup = 'torso' | 'head' | 'arm' | 'leg';
type BoneId = (typeof BONE_IDS)[number];
type BoneMode = 'joint' | 'aim';
type BoneRom = Partial<Record<Channel, Range>>;
interface BoneSegment {
    readonly id: BoneId;
    readonly start: Vec3;
    readonly end: Vec3;
    readonly orientation: Quat;
    readonly length: number;
    readonly side: Side;
    readonly group: BoneGroup;
}
interface Bounds {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
}
interface Bounds3 {
    readonly minX: number;
    readonly minY: number;
    readonly minZ: number;
    readonly maxX: number;
    readonly maxY: number;
    readonly maxZ: number;
}
interface Box {
    readonly kind: 'box';
    readonly centre: Vec3;
    readonly size: Vec3;
    readonly turn: Quat;
}
type Breath = (typeof BREATHS)[number];
interface BuiltLibrary extends Library {
    readonly poseEntries: ReadonlyMap<string, LibraryEntry<PoseSpec>>;
    readonly posesAsWritten: ReadonlyMap<string, AnyPose>;
    readonly sheetsAsWritten: ReadonlyMap<string, LibraryEntry<SheetSpec>>;
    readonly problems: readonly LibraryProblem[];
}
interface Bundle {
    readonly header?: CollectionSpec | BackupSpec;
    readonly documents: readonly OwnDocument[];
    readonly carried: PosesByHash;
    readonly problems: readonly Problem[];
}
interface CameraAngles {
    readonly azimuth: number;
    readonly elevation: number;
    readonly roll: number;
}
type CameraInput = CameraPresetId | {
    [K in keyof CameraAngles]?: number | undefined;
};
type CameraPresetId = keyof typeof CAMERA_PRESETS;
type Channel = 'flex' | 'abduct' | 'twist';
interface ChosenSection {
    readonly section: number;
    readonly steps?: readonly number[];
}
interface ClaimData {
    readonly index: number;
    readonly claim: Expectation;
}
interface CloseName<P extends SearchablePose> {
    readonly name: string;
    readonly pose: P;
}
type CollectionSpec = {
    id: string;
    name: string;
    items: {
        kind: "pose" | "sheet";
        id: string;
        hash?: `sha256:${string}` | undefined;
    }[];
    derivedFrom: Origin[];
    asanakit: 4;
    kind: "collection";
    description?: string | undefined;
    updated?: string | undefined;
    by?: string | undefined;
};
type CollectionSpecInput = {
    id: string;
    name: string;
    asanakit: 4;
    kind: "collection";
    description?: string | undefined;
    items?: {
        kind: "pose" | "sheet";
        id: string;
        hash?: `sha256:${string}` | undefined;
    }[] | undefined;
    derivedFrom?: Origin[] | undefined;
    updated?: string | undefined;
    by?: string | undefined;
};
type ComparedFields = Omit<PoseSpec, 'asanakit' | 'kind' | 'figure' | HistoryField> & {
    readonly 'figure.grounded': PoseSpec['figure']['grounded'];
    readonly 'figure.root.position': PoseSpec['figure']['root']['position'];
    readonly 'figure.root.scale': PoseSpec['figure']['root']['scale'];
};
type ContentHash = `sha256:${string}`;
interface Cylinder {
    readonly kind: 'cylinder';
    readonly from: Vec3;
    readonly to: Vec3;
    readonly radius: number;
}
type DocumentKind = "backup" | "collection" | "pose" | "sheet";
type DocumentOf<Kind extends DocumentKind> = Extract<AnyDocument, {
    readonly kind: Kind;
}>;
interface DocumentRef {
    readonly kind: string;
    readonly id: string;
}
type DragLandmark = `${'elbow' | 'wrist' | 'handTip' | 'knee' | 'ankle' | 'toe'}${'L' | 'R'}` | 'hipCenter' | 'hipJointL' | 'hipJointR' | 'headTop' | 'headCenter';
interface DragOptions {
    readonly planted?: readonly LandmarkId[];
    readonly start?: PoseSpecInput;
    readonly bothSides?: boolean;
    readonly maxTurn?: number;
}
interface DrawnStep {
    readonly side: ExpandedStep['side'];
    readonly camera?: PoseSpec['camera'] | undefined;
}
type DrishtiId = keyof typeof DRISHTIS;
type EditorAction = {
    type: 'set-joint';
    bone: BoneId;
    channel: Channel;
    value: number;
} | {
    type: 'set-aim';
    bone: BoneId;
    channel: AimChannel;
    value: number;
} | {
    type: 'aim-bone';
    bone: BoneId;
    azimuth: number;
    elevation: number;
} | {
    type: 'set-bone-mode';
    bone: BoneId;
    mode: BoneMode;
} | {
    type: 'reset-bone';
    bone: BoneId;
} | {
    type: 'set-root';
    field: RootField;
    value: number;
} | {
    type: 'set-camera';
    camera: PoseSpecInput['camera'];
} | {
    type: 'mirror';
} | {
    type: 'set-meta';
    patch: MetaPatch;
} | {
    type: 'set-muscle';
    list: 'engaged' | 'stretched';
    muscle: MuscleEntry;
    on: boolean;
} | {
    type: 'set-contact';
    landmark: LandmarkId;
    on: boolean;
} | {
    type: 'set-props';
    props: PoseSpecInput['props'];
};
interface Ellipsoid {
    readonly centre: Vec3;
    readonly orientation: Quat;
    readonly radii: EllipsoidRadii;
}
interface EllipsoidRadii {
    readonly side: number;
    readonly front: number;
    readonly up: number;
}
type EmbeddedPoseInput = Omit<PoseSpecInput, 'asanakit' | 'kind'> & {
    asanakit?: PoseSpecInput['asanakit'] | undefined;
    kind?: PoseSpecInput['kind'] | undefined;
};
type EmbeddedVariationInput = {
    id: string;
    name: string;
    extends: PosePin;
    asanakit?: 4 | undefined;
    kind?: "pose" | undefined;
    figure?: {
        root?: {
            position?: [number, number, number] | null | undefined;
            yaw?: number | null | undefined;
            pitch?: number | null | undefined;
            roll?: number | null | undefined;
            scale?: number | null | undefined;
        } | null | undefined;
        joints?: Partial<Record<BoneId, number | {
            flex?: number | undefined;
            extend?: number | undefined;
            abduct?: number | undefined;
            adduct?: number | undefined;
            twist?: number | undefined;
            externalRotation?: number | undefined;
            internalRotation?: number | undefined;
        } | null>> | null | undefined;
        aim?: Partial<Record<BoneId, {
            elevation: number;
            azimuth?: number | undefined;
            twist?: number | undefined;
        } | null>> | null | undefined;
        grounded?: boolean | null | undefined;
    } | null | undefined;
    muscles?: {
        engaged?: MuscleEntry[] | null | undefined;
        stretched?: MuscleEntry[] | null | undefined;
    } | null | undefined;
    sanskrit?: string | null | undefined;
    translation?: string | null | undefined;
    aliases?: string[] | null | undefined;
    family?: string | null | undefined;
    difficulty?: number | null | undefined;
    description?: string | null | undefined;
    tags?: string[] | null | undefined;
    breath?: Breath | null | undefined;
    drishti?: DrishtiId | null | undefined;
    cues?: string[] | null | undefined;
    shows?: BodySide | null | undefined;
    contact?: LandmarkId[] | null | undefined;
    expect?: Expectation[] | null | undefined;
    props?: ({
        type: "ground";
        y?: number | undefined;
        width?: number | undefined;
    } | {
        type: "mat";
        at?: [number, number] | undefined;
        y?: number | undefined;
        width?: number | undefined;
        length?: number | undefined;
        thickness?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "block";
        at: LandmarkId;
        rotation?: number | undefined;
        width?: number | undefined;
        height?: number | undefined;
    } | {
        type: "strap";
        from: LandmarkId;
        to: LandmarkId;
        sag?: number | undefined;
    } | {
        type: "wall";
        at?: [number, number] | undefined;
        yaw?: number | undefined;
    } | {
        type: "bolster";
        length?: number | undefined;
        diameter?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "chair";
        width?: number | undefined;
        depth?: number | undefined;
        seatHeight?: number | undefined;
        backHeight?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "blanket";
        width?: number | undefined;
        length?: number | undefined;
        thickness?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    })[] | null | undefined;
    annotations?: ({
        type: "angle";
        at: LandmarkId;
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        radius?: number | undefined;
    } | {
        type: "line";
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        dashed?: boolean | undefined;
        extend?: number | undefined;
    } | {
        type: "plumb";
        at: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        dashed?: boolean | undefined;
    } | {
        type: "arrow";
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        curve?: number | undefined;
    } | {
        type: "label";
        at: LandmarkId;
        text: string;
        label?: string | undefined;
        color?: string | undefined;
        offset?: [number, number] | undefined;
    } | {
        type: "point";
        at: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
    })[] | null | undefined;
    camera?: CameraPresetId | {
        azimuth?: number | undefined;
        elevation?: number | undefined;
        roll?: number | undefined;
    } | null | undefined;
    counterposes?: string[] | null | undefined;
    cautions?: string[] | null | undefined;
    modifications?: {
        text: string;
        prop?: "blanket" | "block" | "bolster" | "chair" | "ground" | "mat" | "strap" | "wall" | undefined;
    }[] | null | undefined;
    references?: {
        book: string;
        page?: number | undefined;
        plate?: number | undefined;
    }[] | null | undefined;
    review?: {
        status: "draft" | "reviewed";
        date?: string | undefined;
        reference?: string | undefined;
    } | null | undefined;
    source?: string | null | undefined;
    derivedFrom?: Origin[] | null | undefined;
    updated?: string | null | undefined;
    by?: string | null | undefined;
};
interface EndRadii {
    readonly start: number;
    readonly end: number;
}
interface ExactPin {
    readonly id: string;
    readonly hash: ContentHash;
}
interface ExpandedStep {
    readonly pose: PoseSpec;
    readonly label: string;
    readonly section: string;
    readonly breath?: Breath;
    readonly count?: number;
    readonly seconds?: number;
    readonly side: Exclude<StepSide, 'both'>;
    readonly note?: string;
}
interface ExpectData extends ClaimData {
    readonly relation: RelationId;
    readonly measured: number | null;
    readonly limit: number;
}
type Expectation = {
    touch?: [LandmarkId, LandmarkId] | undefined;
    apart?: [LandmarkId, LandmarkId] | undefined;
    onFloor?: LandmarkId | undefined;
    offFloor?: LandmarkId | undefined;
    level?: [LandmarkId, LandmarkId] | undefined;
    stacked?: [LandmarkId, LandmarkId] | undefined;
    straight?: "elbowL" | "elbowR" | "kneeL" | "kneeR" | undefined;
    bent?: "elbowL" | "elbowR" | "kneeL" | "kneeR" | undefined;
    twist?: number | undefined;
    faces?: "down" | "up" | undefined;
    forward?: [LandmarkId, LandmarkId] | undefined;
    backward?: [LandmarkId, LandmarkId] | undefined;
    leftward?: [LandmarkId, LandmarkId] | undefined;
    rightward?: [LandmarkId, LandmarkId] | undefined;
    within?: number | undefined;
    atLeast?: number | undefined;
};
type Fault = {
    readonly [Code in ProblemCode]: {
        readonly code: Code;
    } & ProblemData[Code];
}[ProblemCode];
type FieldChange<Fields> = {
    [Field in keyof Fields]-?: {
        readonly type: 'changed';
        readonly field: Field;
        readonly before: Fields[Field];
        readonly after: Fields[Field];
    };
}[keyof Fields];
type FieldDifference = {
    [Field in keyof ComparedFields]-?: {
        readonly type: 'field';
        readonly field: Field;
        readonly before: ComparedFields[Field];
        readonly after: ComparedFields[Field];
    };
}[keyof ComparedFields];
type FigureInput = NonNullable<PoseSpecInput['figure']>;
interface FigureSolid {
    readonly part: `bone:${BoneId}` | `joint:${LandmarkId}`;
    readonly ellipsoids: readonly Ellipsoid[];
    readonly colour: string;
    readonly outline: SolidOutline | null;
}
type Finding = {
    readonly [Code in IssueCode]: {
        readonly code: Code;
        readonly severity: Severity;
    } & IssueData[Code];
}[IssueCode];
interface FontFace {
    readonly file: string;
    readonly weight: number;
    readonly style: 'normal' | 'italic';
}
interface GridOptions {
    readonly columns: number;
    readonly cellWidth: number;
    readonly cellHeight: number;
    readonly heading?: string;
    readonly numbered?: boolean;
    readonly drawing?: Pick<RenderOptions, 'style' | 'styleOverride' | 'camera' | 'muscles' | 'caption' | 'background'>;
}
interface GroundData {
    readonly landmark: LandmarkId;
    readonly side: Side;
    readonly gap: number;
}
type Grounds = Pick<PoseSpec, 'contact' | 'expect' | 'shows'>;
interface HeadFrame {
    readonly centre: Vec3;
    readonly forward: Vec3;
    readonly up: Vec3;
    readonly left: Vec3;
    readonly nose: Vec3;
    readonly size: number;
}
type HistoryField = "by" | "derivedFrom" | "review" | "updated";
interface InsertPosition {
    readonly at: number;
    readonly atHand?: readonly PoseSpec[];
}
type Issue = Finding & {
    readonly message: string;
};
type IssueCode = (typeof ISSUE_CODES)[number];
interface IssueData {
    'joint-range': AngleData;
    'joint-cannot': AngleData;
    'leg-turned-out': AngleData;
    'cervical-rotation': NeckData;
    'cervical-bend': NeckData;
    'below-ground': GroundData;
    'no-ground-contact': GroundData;
    'contact-off-ground': GroundData;
    'expect-false': ExpectData;
    'expect-order': OrderData;
    'side-missing': AsymmetryData;
    'side-needless': {
        readonly shows: BodySide;
    };
}
interface JointAngle {
    readonly value: number;
    readonly min: number;
    readonly max: number;
}
type JointAxis = (typeof JOINT_AXES)[number];
interface JointDifference {
    readonly type: 'joint';
    readonly bone: BoneId;
    readonly channel: Channel;
    readonly before: number;
    readonly after: number;
}
interface JointRotation {
    readonly flex: number;
    readonly abduct: number;
    readonly twist: number;
}
interface JointTurn {
    readonly by: number;
    readonly bothSides?: boolean;
}
type JointValueInput = NonNullable<FigureInput['joints']>[BoneId];
interface Keypoint {
    readonly index: number;
    readonly name: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
}
type KeypointFormat = (typeof KEYPOINT_FORMATS)[number];
interface KeypointOptions {
    readonly normalize?: boolean;
}
interface KeypointSet {
    readonly format: KeypointFormat;
    readonly space: 'stature' | 'normalized';
    readonly keypoints: readonly Keypoint[];
    readonly edges: readonly (readonly [
        number,
        number
    ])[];
}
type LandmarkId = (typeof LANDMARK_IDS)[number];
interface Library {
    readonly poses: ReadonlyMap<string, PoseSpec>;
    readonly sheets: ReadonlyMap<string, SheetSpec>;
}
interface LibraryEntry<T> {
    readonly file: LibraryFile;
    readonly value: T;
}
interface LibraryFile {
    readonly path: string;
    readonly text: string;
}
interface LibraryListing {
    readonly poses: readonly ListedPose[];
    readonly sheets: readonly ListedSheet[];
}
type LibraryProblem = Problem & {
    readonly file: string;
};
type LimitKey = 'within' | 'atLeast';
type ListedPose = Pick<PoseSpec, 'id' | 'name' | 'sanskrit' | 'translation' | 'aliases' | 'family' | 'difficulty' | 'tags'>;
interface ListedSheet extends Pick<SheetSpec, 'id' | 'name'> {
    readonly steps: number;
}
type Locate = (path: Path) => Place;
type MetaPatch = Partial<Pick<PoseSpecInput, 'name' | 'sanskrit' | 'translation' | 'aliases' | 'family' | 'difficulty' | 'description' | 'tags' | 'cues' | 'drishti' | 'breath' | 'shows'>>;
interface Mismatch {
    readonly received: unknown;
    readonly allowed: Allowed;
}
interface MovementWords {
    readonly positive: string;
    readonly negative: string;
}
interface MuscleDef {
    readonly id: MuscleId;
    readonly label: string;
    readonly latin: string;
    readonly region: 'upper' | 'core' | 'lower';
    readonly pieces: readonly [
        MusclePiece,
        ...MusclePiece[]
    ];
    readonly rounds: readonly [
        start: number,
        end: number
    ];
    readonly layer: number;
    readonly isDeep?: true;
    readonly isHeldAbove?: true;
    readonly isOverHip?: true;
}
type MuscleEntry = "adductors" | "adductorsL" | "adductorsR" | "biceps" | "bicepsL" | "bicepsR" | "deltoid" | "deltoidL" | "deltoidR" | "erectorSpinae" | "erectorSpinaeL" | "erectorSpinaeR" | "forearmFlexors" | "forearmFlexorsL" | "forearmFlexorsR" | "gastrocnemius" | "gastrocnemiusL" | "gastrocnemiusR" | "gluteus" | "gluteusL" | "gluteusR" | "hamstrings" | "hamstringsL" | "hamstringsR" | "hipFlexors" | "hipFlexorsL" | "hipFlexorsR" | "latissimus" | "latissimusL" | "latissimusR" | "obliques" | "obliquesL" | "obliquesR" | "pectoralis" | "pectoralisL" | "pectoralisR" | "quadriceps" | "quadricepsL" | "quadricepsR" | "rectusAbdominis" | "rotatorCuff" | "rotatorCuffL" | "rotatorCuffR" | "serratus" | "serratusL" | "serratusR" | "tibialisAnterior" | "tibialisAnteriorL" | "tibialisAnteriorR" | "trapezius" | "trapeziusL" | "trapeziusR" | "triceps" | "tricepsL" | "tricepsR";
type MuscleId = (typeof MUSCLE_IDS)[number];
interface MuscleOnSide {
    readonly muscle: MuscleId;
    readonly side: MuscleSide;
}
interface MusclePiece {
    readonly bone: BoneBase;
    readonly t0: number;
    readonly t1: number;
    readonly lateral: number;
    readonly sagittal: number;
    readonly width: number;
    readonly atEnd?: Readonly<Record<'lateral' | 'sagittal' | 'width', number>>;
}
interface MuscleSheet {
    readonly id: MuscleEntry;
    readonly colour: string;
    readonly rows: readonly (readonly Vec3[])[];
}
type MuscleSide = BodySide | 'both';
type MuscleWork = PoseSpec['muscles'];
interface NamedSteps {
    readonly name: string;
    readonly steps: readonly {
        readonly pose: string;
        readonly side?: StepSide | undefined;
    }[];
}
interface NeckData extends AngleData {
    readonly bone: 'neck';
    readonly side: 'center';
}
type NoFixReason = 'no-fault' | 'not-hand-or-foot' | 'out-of-reach' | 'new-fault';
interface OrderData extends ClaimData {
    readonly upper: LandmarkId;
    readonly lower: LandmarkId;
    readonly drop: number;
}
type Orientation = (typeof ORIENTATIONS)[number];
type Origin = {
    id: string;
    name: string;
    hash: `sha256:${string}`;
    by?: string | undefined;
};
interface OutdatedPin {
    readonly id: string;
    readonly as: 'pose' | 'base';
    readonly hash: ContentHash;
    readonly pose: PoseSpec;
}
type Over = (place: Vec3, outward: Vec3, reach: number) => number;
type OwnDocument = Exclude<AnyDocument, BackupSpec>;
type Packing = 'pins' | 'full';
interface PagedLayout {
    readonly size: {
        readonly width: number;
        readonly height: number;
        readonly unit: 'mm' | 'px';
    };
    readonly print: number;
    readonly margin: number;
    readonly header: readonly PrintedText[];
    readonly footer: readonly PrintedText[];
    readonly footerBand: number;
    readonly look: {
        readonly show: WordsShown;
        readonly drawing: RenderOptions;
    };
    readonly pages: readonly SheetPageLayout[];
}
type PaperId = keyof typeof PAPERS;
interface PaperSpec {
    readonly id: PaperId;
    readonly widthMm: number;
    readonly heightMm: number;
}
type PartDifference<Place, Fields> = {
    readonly type: 'added';
    readonly to: Place;
} | {
    readonly type: 'removed';
    readonly from: Place;
} | {
    readonly type: 'moved';
    readonly from: Place;
    readonly to: Place;
} | ({
    readonly from: Place;
    readonly to: Place;
} & FieldChange<Fields>);
type Path = readonly (string | number)[];
interface PicturePoint {
    readonly x: number;
    readonly y: number;
    readonly depth: number;
}
interface Place {
    readonly file?: string;
    readonly document?: number;
    readonly path: Path;
    readonly line?: number;
    readonly column?: number;
}
type PlacedCell = PlacedPose | PlacedSection;
interface PlacedEntry {
    readonly sheet: SheetSpecInput;
    readonly id: string;
}
interface PlacedPose {
    readonly kind: 'pose';
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly step: ExpandedStep;
    readonly index: number;
    readonly skeleton: Skeleton;
    readonly stand: Stand;
    readonly number?: PrintedText;
    readonly names: readonly PrintedText[];
    readonly words: readonly PrintedText[];
}
interface PlacedSection {
    readonly kind: 'section';
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly name: string;
    readonly repeat: number;
    readonly texts: readonly PrintedText[];
}
interface Polygon {
    readonly kind: 'polygon';
    readonly corners: readonly Vec3[];
}
interface Polyline {
    readonly kind: 'polyline';
    readonly points: readonly Vec3[];
    readonly radius: number;
}
interface PoseChange {
    readonly id: string;
    readonly as: 'pose' | 'base';
    readonly pose: AnyPose;
}
type PoseDifference = FieldDifference | TurnDifference | JointDifference;
type PoseEntryInput = NonNullable<SheetSpecInput['poses']>[number];
type PoseFinder<Pose = PoseSpec> = (id: string) => Pose | undefined;
type PoseFix = {
    readonly fixed: true;
    readonly pose: PoseSpecInput;
} | {
    readonly fixed: false;
    readonly reason: NoFixReason;
    readonly raised: readonly Issue[];
};
interface PoseLibrary {
    readonly poses: PoseShelf;
    readonly posesAsWritten: PoseShelf<AnyPose>;
    readonly versions?: readonly PoseSpec[];
}
type PosePin = {
    id: string;
    hash?: `sha256:${string}` | undefined;
};
type PoseShelf<Pose = PoseSpec> = Pick<ReadonlyMap<string, Pose>, 'has' | 'get'>;
interface PoseSources<Pose = PoseSpec> {
    readonly own?: PoseShelf<Pose>;
    readonly library?: PoseShelf<Pose>;
}
type PoseSpec = {
    id: string;
    name: string;
    aliases: string[];
    tags: string[];
    cues: string[];
    contact: LandmarkId[];
    expect: Expectation[];
    figure: {
        grounded: boolean;
        root: {
            position: [number, number, number];
            yaw: number;
            pitch: number;
            roll: number;
            scale: number;
        };
        joints: Partial<Record<BoneId, number | {
            flex?: number | undefined;
            extend?: number | undefined;
            abduct?: number | undefined;
            adduct?: number | undefined;
            twist?: number | undefined;
            externalRotation?: number | undefined;
            internalRotation?: number | undefined;
        }>>;
        aim: Partial<Record<BoneId, {
            azimuth: number;
            elevation: number;
            twist: number;
        }>>;
    };
    props: Prop[];
    annotations: ({
        type: "angle";
        at: LandmarkId;
        from: LandmarkId;
        to: LandmarkId;
        radius: number;
        label?: string | undefined;
        color?: string | undefined;
    } | {
        type: "line";
        from: LandmarkId;
        to: LandmarkId;
        dashed: boolean;
        extend: number;
        label?: string | undefined;
        color?: string | undefined;
    } | {
        type: "plumb";
        at: LandmarkId;
        dashed: boolean;
        label?: string | undefined;
        color?: string | undefined;
    } | {
        type: "arrow";
        from: LandmarkId;
        to: LandmarkId;
        curve: number;
        label?: string | undefined;
        color?: string | undefined;
    } | {
        type: "label";
        at: LandmarkId;
        text: string;
        offset: [number, number];
        label?: string | undefined;
        color?: string | undefined;
    } | {
        type: "point";
        at: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
    })[];
    muscles: {
        engaged: MuscleEntry[];
        stretched: MuscleEntry[];
    };
    camera: CameraPresetId | {
        azimuth: number;
        elevation: number;
        roll: number;
    };
    counterposes: string[];
    cautions: string[];
    modifications: {
        text: string;
        prop?: "blanket" | "block" | "bolster" | "chair" | "ground" | "mat" | "strap" | "wall" | undefined;
    }[];
    references: {
        book: string;
        page?: number | undefined;
        plate?: number | undefined;
    }[];
    derivedFrom: Origin[];
    asanakit: 4;
    kind: "pose";
    sanskrit?: string | undefined;
    translation?: string | undefined;
    family?: string | undefined;
    difficulty?: number | undefined;
    description?: string | undefined;
    breath?: Breath | undefined;
    drishti?: DrishtiId | undefined;
    shows?: BodySide | undefined;
    review?: {
        status: "draft" | "reviewed";
        date?: string | undefined;
        reference?: string | undefined;
    } | undefined;
    source?: string | undefined;
    updated?: string | undefined;
    by?: string | undefined;
};
type PoseSpecInput = {
    id: string;
    name: string;
    asanakit: 4;
    kind: "pose";
    sanskrit?: string | undefined;
    translation?: string | undefined;
    aliases?: string[] | undefined;
    family?: string | undefined;
    difficulty?: number | undefined;
    description?: string | undefined;
    tags?: string[] | undefined;
    breath?: Breath | undefined;
    drishti?: DrishtiId | undefined;
    cues?: string[] | undefined;
    shows?: BodySide | undefined;
    contact?: LandmarkId[] | undefined;
    expect?: Expectation[] | undefined;
    figure?: {
        grounded?: boolean | undefined;
        root?: {
            position?: [number, number, number] | undefined;
            yaw?: number | undefined;
            pitch?: number | undefined;
            roll?: number | undefined;
            scale?: number | undefined;
        } | undefined;
        joints?: Partial<Record<BoneId, number | {
            flex?: number | undefined;
            extend?: number | undefined;
            abduct?: number | undefined;
            adduct?: number | undefined;
            twist?: number | undefined;
            externalRotation?: number | undefined;
            internalRotation?: number | undefined;
        }>> | undefined;
        aim?: Partial<Record<BoneId, {
            elevation: number;
            azimuth?: number | undefined;
            twist?: number | undefined;
        }>> | undefined;
    } | undefined;
    props?: ({
        type: "ground";
        y?: number | undefined;
        width?: number | undefined;
    } | {
        type: "mat";
        at?: [number, number] | undefined;
        y?: number | undefined;
        width?: number | undefined;
        length?: number | undefined;
        thickness?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "block";
        at: LandmarkId;
        rotation?: number | undefined;
        width?: number | undefined;
        height?: number | undefined;
    } | {
        type: "strap";
        from: LandmarkId;
        to: LandmarkId;
        sag?: number | undefined;
    } | {
        type: "wall";
        at?: [number, number] | undefined;
        yaw?: number | undefined;
    } | {
        type: "bolster";
        length?: number | undefined;
        diameter?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "chair";
        width?: number | undefined;
        depth?: number | undefined;
        seatHeight?: number | undefined;
        backHeight?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "blanket";
        width?: number | undefined;
        length?: number | undefined;
        thickness?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    })[] | undefined;
    annotations?: ({
        type: "angle";
        at: LandmarkId;
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        radius?: number | undefined;
    } | {
        type: "line";
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        dashed?: boolean | undefined;
        extend?: number | undefined;
    } | {
        type: "plumb";
        at: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        dashed?: boolean | undefined;
    } | {
        type: "arrow";
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        curve?: number | undefined;
    } | {
        type: "label";
        at: LandmarkId;
        text: string;
        label?: string | undefined;
        color?: string | undefined;
        offset?: [number, number] | undefined;
    } | {
        type: "point";
        at: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
    })[] | undefined;
    muscles?: {
        engaged?: MuscleEntry[] | undefined;
        stretched?: MuscleEntry[] | undefined;
    } | undefined;
    camera?: CameraPresetId | {
        azimuth?: number | undefined;
        elevation?: number | undefined;
        roll?: number | undefined;
    } | undefined;
    counterposes?: string[] | undefined;
    cautions?: string[] | undefined;
    modifications?: {
        text: string;
        prop?: "blanket" | "block" | "bolster" | "chair" | "ground" | "mat" | "strap" | "wall" | undefined;
    }[] | undefined;
    references?: {
        book: string;
        page?: number | undefined;
        plate?: number | undefined;
    }[] | undefined;
    review?: {
        status: "draft" | "reviewed";
        date?: string | undefined;
        reference?: string | undefined;
    } | undefined;
    source?: string | undefined;
    derivedFrom?: Origin[] | undefined;
    updated?: string | undefined;
    by?: string | undefined;
};
type PosesByHash = ReadonlyMap<ContentHash, PoseSpec>;
type Primitive = Polygon | Surface | Box | Polyline | Cylinder;
interface PrintedText {
    readonly block: TextBlock;
    readonly at: readonly [
        x: number,
        y: number
    ];
    readonly tone: 'color' | 'muted';
    readonly anchor: 'start' | 'middle' | 'end';
}
type Problem = Fault & Place & {
    readonly message: string;
};
type ProblemCode = keyof ProblemData;
interface ProblemData {
    'not-utf-8': object;
    'yaml-syntax': {
        readonly reason: SyntaxReason;
    };
    'yaml-version': {
        readonly received: string;
    };
    'several-documents': object;
    'end-mark': object;
    'empty-text': object;
    'no-map': object;
    anchor: object;
    alias: object;
    tag: object;
    'merge-key': object;
    'half-character': object;
    'key-no-word': object;
    'key-forbidden': object;
    'key-twice': {
        readonly firstLine: number;
    };
    'wrong-version': {
        readonly received: unknown;
        readonly allowed: number;
    };
    'wrong-kind': {
        readonly received: string;
        readonly wanted: readonly string[];
    };
    'unknown-key': UnknownWord & {
        readonly belongs: readonly Path[];
    };
    missing: {
        readonly allowed: Allowed;
    };
    'wrong-type': Mismatch;
    'unknown-word': UnknownWord;
    'out-of-range': {
        readonly received: number;
        readonly allowed: Allowed;
    };
    'not-whole': {
        readonly received: number;
        readonly allowed: Allowed;
    };
    'not-finite': object;
    'no-text': object;
    'character-forbidden': {
        readonly character: string;
    };
    'not-an-id': {
        readonly received: string;
        readonly nearest: readonly string[];
    };
    'not-a-hash': {
        readonly received: string;
    };
    'not-a-date': {
        readonly received: string;
    };
    'wrong-length': {
        readonly received: number;
        readonly allowed: Allowed;
    };
    'joint-and-aim': {
        readonly bone: BoneId;
    };
    'azimuth-at-pole': {
        readonly bone: BoneId;
        readonly azimuth: number;
        readonly elevation: number;
    };
    'axis-twice': {
        readonly names: readonly [
            string,
            string
        ];
    };
    'muscle-twice': {
        readonly muscle: MuscleId;
        readonly entry: MuscleEntry;
        readonly first: MuscleEntry;
    };
    'not-one-relation': {
        readonly found: readonly RelationId[];
    };
    'limit-of-another': {
        readonly received: LimitKey;
        readonly relation: RelationId;
        readonly limit?: LimitKey;
    };
    'landmark-twice': {
        readonly landmark: LandmarkId;
    };
    'twist-of-zero': object;
    'pose-not-in-sheet': {
        readonly received: string;
        readonly nearest: readonly string[];
    };
    'pose-twice': {
        readonly pose: string;
    };
    'count-and-seconds': object;
    'too-many-pages': {
        readonly wanted: number;
        readonly needed: number;
        readonly columns: number;
    };
    'item-twice': DocumentRef;
    'header-not-first': {
        readonly kind: string;
    };
    'document-twice': DocumentRef & {
        readonly first: number;
    };
    'document-missing': DocumentRef;
    'document-changed': DocumentRef & {
        readonly hash: ContentHash;
        readonly found: ContentHash;
    };
    'which-version': DocumentRef;
    'document-not-listed': DocumentRef;
    'base-not-in-file': {
        readonly base: string;
        readonly hash?: ContentHash;
    };
    'pose-not-carried': {
        readonly pose: string;
    };
    'unknown-pose': {
        readonly pose: string;
    };
    'pose-not-pinned': {
        readonly pose: string;
        readonly found?: ContentHash;
    };
    'pose-changed': {
        readonly pose: string;
        readonly hash: ContentHash;
        readonly found: ContentHash;
    };
    'pose-without-side': {
        readonly section: string;
        readonly step: number;
        readonly pose: string;
    };
    'unknown-counterpose': {
        readonly pose: string;
    };
    'base-needed': object;
    'unknown-base': {
        readonly base: string;
    };
    'base-is-variation': {
        readonly base: string;
        readonly itsBase: string;
    };
    'base-not-pinned': {
        readonly base: string;
        readonly found?: ContentHash;
    };
    'base-changed': {
        readonly base: string;
        readonly hash: ContentHash;
        readonly found: ContentHash;
    };
    'hash-not-compared': {
        readonly id: string;
    };
    'duplicate-id': {
        readonly kind: string;
        readonly id: string;
        readonly firstFile: string;
    };
    'no-library-file': object;
}
type Prop = {
    type: "ground";
    y: number;
    width: number;
} | {
    type: "mat";
    at: [number, number];
    y: number;
    width: number;
    length: number;
    thickness: number;
    yaw: number;
} | {
    type: "block";
    at: LandmarkId;
    rotation: number;
    width: number;
    height: number;
} | {
    type: "strap";
    from: LandmarkId;
    to: LandmarkId;
    sag: number;
} | {
    type: "wall";
    at: [number, number];
    yaw: number;
} | {
    length: number;
    diameter: number;
    at: [number, number];
    y: number;
    yaw: number;
    type: "bolster";
} | {
    width: number;
    depth: number;
    seatHeight: number;
    backHeight: number;
    at: [number, number];
    y: number;
    yaw: number;
    type: "chair";
} | {
    width: number;
    length: number;
    thickness: number;
    at: [number, number];
    y: number;
    yaw: number;
    type: "blanket";
};
type PropOf<T extends Prop['type']> = Extract<Prop, {
    type: T;
}>;
interface PropShapes {
    readonly drawn: readonly Primitive[];
    readonly solid: readonly Primitive[];
}
type PropType = Prop['type'];
type Quat = readonly [
    number,
    number,
    number,
    number
];
interface Range extends MovementWords {
    readonly min: number;
    readonly max: number;
    readonly plain?: MovementWords;
    readonly straight?: {
        readonly min: number;
        readonly max: number;
        readonly upTo: number;
        readonly fullFrom: number;
    };
    readonly zero?: string;
}
interface ReadFrom {
    readonly name: string;
    readonly locate: Locate;
}
type RelationId = (typeof RELATION_IDS)[number];
interface RelationLimit {
    readonly key: LimitKey;
    readonly unit: 'stature' | 'degree';
    readonly usual?: number;
}
interface RenderOptions extends TeachingMarks {
    readonly width?: number;
    readonly height?: number;
    readonly style?: StyleId;
    readonly styleOverride?: StyleOverride;
    readonly rig?: Rig;
    readonly camera?: CameraInput;
    readonly skeleton?: Skeleton;
    readonly stand?: Stand;
    readonly title?: boolean;
    readonly caption?: boolean;
    readonly background?: string;
    readonly muscles?: boolean;
}
interface ResolvedSheet<Sheet extends SheetSpecInput> {
    readonly sheet: Sheet;
    readonly problems: readonly Problem[];
}
interface Rig {
    readonly name: string;
    readonly bones: readonly BoneDef[];
}
interface Ring {
    readonly centre: Vec3;
    readonly left: Vec3;
    readonly front: Vec3;
    readonly lean: Vec3;
}
type RootField = 'yaw' | 'pitch' | 'roll';
interface Rung {
    readonly ring: Ring;
    readonly middle: number;
    readonly half: number;
    readonly full: number;
    readonly width: number;
    readonly along: number;
}
type SearchablePose = Pick<PoseSpec, 'id' | 'name' | 'sanskrit' | 'translation' | 'aliases' | 'family' | 'tags'>;
type SectionFields = Omit<SectionSpec, 'steps' | HistoryField>;
type SectionSpec = SheetSpec['sections'][number];
type Severity = 'error' | 'warning';
type SheetDifference = ({
    readonly of: 'sheet';
} & FieldChange<SheetFields>) | ({
    readonly of: 'section';
} & PartDifference<number, SectionFields>) | ({
    readonly of: 'step';
} & PartDifference<StepPlace, StepFields>);
type SheetFields = Omit<SheetSpec, 'asanakit' | 'kind' | 'sections' | 'poses' | HistoryField>;
interface SheetLayout extends PagedLayout {
    readonly sheet: SheetSpec;
    readonly paper: PaperSpec;
    readonly columns: number;
    readonly problems: readonly Problem[];
}
interface SheetPageLayout {
    readonly page: number;
    readonly cells: readonly PlacedCell[];
}
type SheetSection = NonNullable<SheetSpecInput['sections']>[number];
type SheetSpec = {
    id: string;
    name: string;
    print: {
        paper: PaperId;
        orientation: Orientation;
        columns: number | {
            pages: number;
        };
        style: StyleId;
        show: {
            sanskrit: boolean;
            breath: boolean;
            numbers: boolean;
            cues: boolean;
            notes: boolean;
            count: boolean;
            side: boolean;
        };
    };
    startSide: BodySide;
    sections: {
        name: string;
        repeat: number;
        steps: {
            pose: string;
            side: StepSide;
            label?: string | undefined;
            breath?: Breath | undefined;
            count?: number | undefined;
            seconds?: number | undefined;
            note?: string | undefined;
            camera?: CameraPresetId | {
                azimuth: number;
                elevation: number;
                roll: number;
            } | undefined;
        }[];
        derivedFrom: Origin[];
    }[];
    poses: (PoseSpec | PosePin | {
        asanakit: 4;
        kind: "pose";
        id: string;
        name: string;
        extends: PosePin;
        figure?: {
            root?: {
                position?: [number, number, number] | null | undefined;
                yaw?: number | null | undefined;
                pitch?: number | null | undefined;
                roll?: number | null | undefined;
                scale?: number | null | undefined;
            } | null | undefined;
            joints?: Partial<Record<BoneId, number | {
                flex?: number | undefined;
                extend?: number | undefined;
                abduct?: number | undefined;
                adduct?: number | undefined;
                twist?: number | undefined;
                externalRotation?: number | undefined;
                internalRotation?: number | undefined;
            } | null>> | null | undefined;
            aim?: Partial<Record<BoneId, {
                azimuth: number;
                elevation: number;
                twist: number;
            } | null>> | null | undefined;
            grounded?: boolean | null | undefined;
        } | null | undefined;
        muscles?: {
            engaged?: MuscleEntry[] | null | undefined;
            stretched?: MuscleEntry[] | null | undefined;
        } | null | undefined;
        sanskrit?: string | null | undefined;
        translation?: string | null | undefined;
        aliases?: string[] | null | undefined;
        family?: string | null | undefined;
        difficulty?: number | null | undefined;
        description?: string | null | undefined;
        tags?: string[] | null | undefined;
        breath?: Breath | null | undefined;
        drishti?: DrishtiId | null | undefined;
        cues?: string[] | null | undefined;
        shows?: BodySide | null | undefined;
        contact?: LandmarkId[] | null | undefined;
        expect?: Expectation[] | null | undefined;
        props?: Prop[] | null | undefined;
        annotations?: ({
            type: "angle";
            at: LandmarkId;
            from: LandmarkId;
            to: LandmarkId;
            radius: number;
            label?: string | undefined;
            color?: string | undefined;
        } | {
            type: "line";
            from: LandmarkId;
            to: LandmarkId;
            dashed: boolean;
            extend: number;
            label?: string | undefined;
            color?: string | undefined;
        } | {
            type: "plumb";
            at: LandmarkId;
            dashed: boolean;
            label?: string | undefined;
            color?: string | undefined;
        } | {
            type: "arrow";
            from: LandmarkId;
            to: LandmarkId;
            curve: number;
            label?: string | undefined;
            color?: string | undefined;
        } | {
            type: "label";
            at: LandmarkId;
            text: string;
            offset: [number, number];
            label?: string | undefined;
            color?: string | undefined;
        } | {
            type: "point";
            at: LandmarkId;
            label?: string | undefined;
            color?: string | undefined;
        })[] | null | undefined;
        camera?: CameraPresetId | {
            azimuth: number;
            elevation: number;
            roll: number;
        } | null | undefined;
        counterposes?: string[] | null | undefined;
        cautions?: string[] | null | undefined;
        modifications?: {
            text: string;
            prop?: "blanket" | "block" | "bolster" | "chair" | "ground" | "mat" | "strap" | "wall" | undefined;
        }[] | null | undefined;
        references?: {
            book: string;
            page?: number | undefined;
            plate?: number | undefined;
        }[] | null | undefined;
        review?: {
            status: "draft" | "reviewed";
            date?: string | undefined;
            reference?: string | undefined;
        } | null | undefined;
        source?: string | null | undefined;
        derivedFrom?: Origin[] | null | undefined;
        updated?: string | null | undefined;
        by?: string | null | undefined;
    })[];
    derivedFrom: Origin[];
    asanakit: 4;
    kind: "sheet";
    description?: string | undefined;
    footer?: string | undefined;
    updated?: string | undefined;
    by?: string | undefined;
};
type SheetSpecInput = {
    id: string;
    name: string;
    asanakit: 4;
    kind: "sheet";
    description?: string | undefined;
    footer?: string | undefined;
    print?: {
        paper?: PaperId | undefined;
        orientation?: Orientation | undefined;
        columns?: number | {
            pages: number;
        } | undefined;
        style?: StyleId | undefined;
        show?: {
            sanskrit?: boolean | undefined;
            breath?: boolean | undefined;
            numbers?: boolean | undefined;
            cues?: boolean | undefined;
            notes?: boolean | undefined;
            count?: boolean | undefined;
            side?: boolean | undefined;
        } | undefined;
    } | undefined;
    startSide?: BodySide | undefined;
    sections?: {
        name: string;
        steps: {
            pose: string;
            label?: string | undefined;
            breath?: Breath | undefined;
            count?: number | undefined;
            seconds?: number | undefined;
            side?: StepSide | undefined;
            note?: string | undefined;
            camera?: CameraPresetId | {
                azimuth?: number | undefined;
                elevation?: number | undefined;
                roll?: number | undefined;
            } | undefined;
        }[];
        repeat?: number | undefined;
        derivedFrom?: Origin[] | undefined;
    }[] | undefined;
    poses?: (EmbeddedPoseInput | PosePin | EmbeddedVariationInput)[] | undefined;
    derivedFrom?: Origin[] | undefined;
    updated?: string | undefined;
    by?: string | undefined;
};
type SheetStep = SheetSection['steps'][number];
type Side = 'left' | 'right' | 'center';
interface SidelessStep {
    readonly section: string;
    readonly step: number;
    readonly pose: string;
    readonly path: Path;
}
type Sides = 'one' | 'both';
interface Skeleton {
    readonly rig: Rig;
    readonly scale: number;
    readonly bones: Record<BoneId, BoneSegment>;
    readonly landmarks: Record<LandmarkId, Vec3>;
    readonly bounds: Bounds3;
    readonly height: number;
}
interface SolidOutline {
    readonly colour: string;
    readonly thickness: number;
}
interface Stand {
    readonly scale: number;
    readonly floor: number;
    readonly middle?: number;
    readonly room?: {
        readonly top: number;
        readonly bottom: number;
    };
}
type StepFields = Omit<StepSpec, 'pose'> & {
    readonly pose: {
        readonly id: string;
        readonly hash: ContentHash;
    };
};
interface StepPlace {
    readonly section: number;
    readonly step: number;
}
type StepSide = (typeof STEP_SIDES)[number];
type StepSpec = SectionSpec['steps'][number];
interface Strip {
    readonly on: BoneId | 'torso';
    readonly span: readonly [
        number,
        number
    ];
    readonly length: number;
    readonly share: readonly [
        from: number,
        to: number
    ];
    readonly evenOver: number;
    readonly rungAt: (share: number) => Rung;
}
interface Style {
    readonly id: StyleId;
    readonly background: string;
    readonly padding: number;
    readonly hand: number;
    readonly figure: {
        readonly stroke: string;
        readonly strokeLeft: string;
        readonly strokeWidth: number;
        readonly body: 'line' | 'outline' | 'solid';
        readonly lineCap: 'round' | 'butt' | 'square';
        readonly joints: 'none' | 'dots';
        readonly jointRadius: number;
        readonly occlusionGap: number;
    };
    readonly head: {
        readonly shape: 'ellipse' | 'circle' | 'none';
        readonly rx: number;
        readonly ry: number;
        readonly fill: string;
        readonly stroke: string;
        readonly strokeWidth: number;
        readonly shade: string;
        readonly shadeOpacity: number;
    };
    readonly muscles: {
        readonly show: boolean;
        readonly engaged: string;
        readonly stretched: string;
        readonly stripe: number;
        readonly gap: number;
    };
    readonly props: {
        readonly stroke: string;
        readonly fill: string;
        readonly strokeWidth: number;
    };
    readonly annotation: {
        readonly stroke: string;
        readonly strokeWidth: number;
        readonly accent: string;
        readonly color: string;
        readonly fontFamily: string;
        readonly fontSize: number;
        readonly dash: string;
    };
    readonly text: {
        readonly color: string;
        readonly muted: string;
        readonly fontFamily: string;
        readonly titleSize: number;
        readonly captionSize: number;
    };
}
type StyleId = keyof typeof STYLE_NAMES;
type StyleOverride = {
    readonly [K in keyof Style]?: Style[K] extends object ? Partial<Style[K]> : Style[K];
};
interface Surface {
    readonly kind: 'surface';
    readonly corners: readonly Vec3[];
}
type SyntaxReason = 'tab' | 'indent' | 'nested-key' | 'no-colon' | 'not-closed' | 'open-quote' | 'no-comma' | 'first-letter' | 'leftover' | 'escape' | 'other';
interface TeachingMarks {
    readonly gaze?: boolean;
    readonly breath?: boolean;
}
interface TextBlock {
    readonly face: FontFace;
    readonly size: number;
    readonly lines: readonly TextLine[];
    readonly height: number;
    readonly torn: boolean;
}
interface TextLine {
    readonly text: string;
    readonly paragraph: number;
    readonly dy: number;
}
interface TurnDifference {
    readonly type: 'turn';
    readonly before: Pick<PoseSpec['figure']['root'], 'yaw' | 'pitch' | 'roll'>;
    readonly after: Pick<PoseSpec['figure']['root'], 'yaw' | 'pitch' | 'roll'>;
}
interface UnknownWord {
    readonly received: string;
    readonly allowed: Extract<Allowed, {
        readonly what: 'words';
    }>;
    readonly nearest: readonly string[];
}
type VariationSpec = {
    asanakit: 4;
    kind: "pose";
    id: string;
    name: string;
    extends: PosePin;
    figure?: {
        root?: {
            position?: [number, number, number] | null | undefined;
            yaw?: number | null | undefined;
            pitch?: number | null | undefined;
            roll?: number | null | undefined;
            scale?: number | null | undefined;
        } | null | undefined;
        joints?: Partial<Record<BoneId, number | {
            flex?: number | undefined;
            extend?: number | undefined;
            abduct?: number | undefined;
            adduct?: number | undefined;
            twist?: number | undefined;
            externalRotation?: number | undefined;
            internalRotation?: number | undefined;
        } | null>> | null | undefined;
        aim?: Partial<Record<BoneId, {
            elevation: number;
            azimuth?: number | undefined;
            twist?: number | undefined;
        } | null>> | null | undefined;
        grounded?: boolean | null | undefined;
    } | null | undefined;
    muscles?: {
        engaged?: MuscleEntry[] | null | undefined;
        stretched?: MuscleEntry[] | null | undefined;
    } | null | undefined;
    sanskrit?: string | null | undefined;
    translation?: string | null | undefined;
    aliases?: string[] | null | undefined;
    family?: string | null | undefined;
    difficulty?: number | null | undefined;
    description?: string | null | undefined;
    tags?: string[] | null | undefined;
    breath?: Breath | null | undefined;
    drishti?: DrishtiId | null | undefined;
    cues?: string[] | null | undefined;
    shows?: BodySide | null | undefined;
    contact?: LandmarkId[] | null | undefined;
    expect?: Expectation[] | null | undefined;
    props?: ({
        type: "ground";
        y?: number | undefined;
        width?: number | undefined;
    } | {
        type: "mat";
        at?: [number, number] | undefined;
        y?: number | undefined;
        width?: number | undefined;
        length?: number | undefined;
        thickness?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "block";
        at: LandmarkId;
        rotation?: number | undefined;
        width?: number | undefined;
        height?: number | undefined;
    } | {
        type: "strap";
        from: LandmarkId;
        to: LandmarkId;
        sag?: number | undefined;
    } | {
        type: "wall";
        at?: [number, number] | undefined;
        yaw?: number | undefined;
    } | {
        type: "bolster";
        length?: number | undefined;
        diameter?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "chair";
        width?: number | undefined;
        depth?: number | undefined;
        seatHeight?: number | undefined;
        backHeight?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    } | {
        type: "blanket";
        width?: number | undefined;
        length?: number | undefined;
        thickness?: number | undefined;
        at?: [number, number] | undefined;
        y?: number | undefined;
        yaw?: number | undefined;
    })[] | null | undefined;
    annotations?: ({
        type: "angle";
        at: LandmarkId;
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        radius?: number | undefined;
    } | {
        type: "line";
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        dashed?: boolean | undefined;
        extend?: number | undefined;
    } | {
        type: "plumb";
        at: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        dashed?: boolean | undefined;
    } | {
        type: "arrow";
        from: LandmarkId;
        to: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
        curve?: number | undefined;
    } | {
        type: "label";
        at: LandmarkId;
        text: string;
        label?: string | undefined;
        color?: string | undefined;
        offset?: [number, number] | undefined;
    } | {
        type: "point";
        at: LandmarkId;
        label?: string | undefined;
        color?: string | undefined;
    })[] | null | undefined;
    camera?: CameraPresetId | {
        azimuth?: number | undefined;
        elevation?: number | undefined;
        roll?: number | undefined;
    } | null | undefined;
    counterposes?: string[] | null | undefined;
    cautions?: string[] | null | undefined;
    modifications?: {
        text: string;
        prop?: "blanket" | "block" | "bolster" | "chair" | "ground" | "mat" | "strap" | "wall" | undefined;
    }[] | null | undefined;
    references?: {
        book: string;
        page?: number | undefined;
        plate?: number | undefined;
    }[] | null | undefined;
    review?: {
        status: "draft" | "reviewed";
        date?: string | undefined;
        reference?: string | undefined;
    } | null | undefined;
    source?: string | null | undefined;
    derivedFrom?: Origin[] | null | undefined;
    updated?: string | null | undefined;
    by?: string | null | undefined;
};
type Vec3 = readonly [
    number,
    number,
    number
];
type WordsShown = SheetSpec['print']['show'] & {
    readonly sideInTitle: boolean;
};
```

## @franzenzenhofer/asanakit-engine/fonts/*

Files, not a module: ./fonts/*
