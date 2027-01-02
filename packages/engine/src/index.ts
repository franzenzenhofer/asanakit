/**
 * What the engine gives out. Everything else in this package is its inside.
 *
 * Each group says who needs it. A type is here when a name of this list takes it or returns it. `api.md` shows every
 * name with its signature; `npm run api:update` writes it, and a test compares.
 */

// Documents: text in, a checked document out, and back. For everybody who reads, edits or writes a file.
export {
  applyVariation, canonicalPose, completePose, completeSheet, contentHash, DOCUMENT_KINDS, extractVariation, fork, forkVariation, FORMAT_VERSION, FormatError, isDocumentFile, isDocumentText, isPin, isVariation,
  jsonSchema, mirrorPose, parseAnyPose, parseAuthoredPose, parseAuthoredSheet, parseDocument, parsePose, parseSheet, placesIn, readBundle,
  serializeDocument, serializePose, serializeSheet, textOfFile, writeBundle,
  type AnyDocument, type AnyDocumentInput, type AnyPose, type BackupSpec, type BackupSpecInput, type Bundle, type CollectionSpec, type CollectionSpecInput,
  type ContentHash, type DocumentKind, type DocumentOf, type DocumentRef, type EmbeddedPoseInput, type EmbeddedVariationInput, type HistoryField,
  type Origin, type OwnDocument, type PosesByHash, type PoseEntryInput, type PosePin, type PoseSpec, type PoseSpecInput, type Prop, type SectionSpec, type SheetSpec, type SheetSpecInput, type StepSpec,
  type Expectation, type RelationId, type LimitKey,
  type Allowed, type Fault, type Locate, type Mismatch, type Path, type Place, type Problem, type ProblemCode, type ProblemData,
  type SyntaxReason, type UnknownWord, type VariationSpec,
} from './format/index.js';

// The words a document may use, with their names and limits: for menus, sliders, help texts and checks of input.
export {
  BODY_SIDES, BREATHS, DEFAULT_STYLE_ID, DRISHTI_IDS, DRISHTIS, MUSCLE_ENTRIES, MUSCLE_IDS, muscleAndSide, muscleEntry, namedSides, ORIENTATIONS, PAPER_IDS, PAPERS, RECOMMENDED_FAMILIES, RECOMMENDED_TAGS,
  STEP_SIDES, STYLE_IDS, STYLE_NAMES, type BodySide, type Breath, type DrishtiId, type MuscleEntry, type MuscleId, type MuscleOnSide, type MuscleSide, type Orientation, type PaperId, type StepSide, type StyleId,
} from './format/index.js';
export { RELATION_IDS, RELATION_LIMITS, type RelationLimit } from './format/index.js';
export { BONE_IDS, JOINT_AXES, LANDMARK_IDS, type BoneId, type JointAxis, type LandmarkId } from './core/types.js';
export { CAMERA_PRESET_IDS, CAMERA_PRESETS, isCameraPresetId, type CameraPresetId } from './core/camera.js';
// `rangeAt` is for a slider: a straight knee hardly turns, so where its range ends hangs on the bend. `ROM` has the words and the widest range.
export {
  channelsOf, isHinge, MOST_TURNED_OUT, rangeAt, ROM, termFor, type BoneRom, type Channel, type MovementWords, type Range,
} from './anatomy/rom.js';
export { FAR_OUTSIDE_DEG } from './anatomy/rom-check.js';
export { jointName } from './anatomy/joint-name.js';
export { muscleName, MUSCLES, type BoneBase, type MuscleDef, type MusclePiece } from './anatomy/muscles.js';
export { FONT, isStyleId, STYLES, type FontFace, type Style, type StyleOverride } from './render/index.js';

// A set of files as poses and sheets that can be found by id: for the CLI, the Studio and the bundled library.
export {
  buildWholeLibrary, isLibraryFile, libraryListing, readLibrary,
  type BuiltLibrary, type Library, type LibraryEntry, type LibraryFile, type LibraryListing, type LibraryProblem,
  type ListedPose, type ListedSheet,
} from './library/index.js';

// Finding poses by what a person types: any usual spelling of a Sanskrit name, best find first, and the
// closest names when nothing is found. For the Studio and the CLI.
export { closestNames, searchPoses, type CloseName, type SearchablePose } from './search/index.js';

// The solved figure, and the camera that looks at it: for every output and for posing by hand.
export { solvePose } from './solve.js';
export { boneEndingAt, jointsOfBone } from './core/skeleton.js';
export { resolveCamera, type CameraAngles, type CameraInput } from './core/camera.js';
export type { BoneDef, BoneGroup, BoneSegment, Bounds, Bounds3, JointRotation, Rig, Side, Skeleton } from './core/types.js';
export type { Quat } from './core/quat.js';
export type { Vec2 } from './core/vec2.js';
export type { Vec3 } from './core/vec3.js';

// From a pose to places in its picture and back: for dots on the figure that a finger can pull, and for frames that fit it.
export { pictureBounds, projectLandmarks, unproject, type PicturePoint } from './render/index.js';

// The pen of the figures: a stroke along points, as an outline to fill. For a mark that stands beside figures, such as the one of the Studio.
export { drawnAlong, type Ink } from './render/hand.js';

// The body as a solid, for the packages that build on a solved figure: the 3D scene and physics.
export { bodyPoint, HEAD_RADII, HEEL, LIMB_RADII, type EllipsoidRadii, type EndRadii } from './core/body.js';
export { bodyPieces, type BodyPiece } from './core/body-pieces.js';
// `lowestPointOf` is for the Studio: a part of the body that is pulled down stops where its skin is on the floor, not its joint.
export { lowestPoint, lowestPointOf } from './core/floor.js';
export { lowestHeight, touchPoint, type Ellipsoid } from './core/ellipsoid.js';
// A body gives a little where it rests, so a point on it is not where the skeleton has it: `carryAlong` takes it there and back.
export { carryAlong, figureSolids, muscleSheets, setInPicture, setOnFloor, type FigureSolid, type Grounds, type MuscleSheet, type MuscleWork, type SolidOutline } from './render/index.js';
export { headFrame, type HeadFrame } from './core/head.js';
export { rotationTo } from './core/quat.js';
export { moveSkeleton } from './core/skeleton.js';

// The check of a text before the bundled font draws it: for the packages that make a PNG or a PDF, which take no other font.
export { requireCharacters } from './render/index.js';

// The things in the room, as shapes in world space: for the 3D scene, which makes a mesh of each.
export { propShapes } from './props/registry.js';
export type { PropOf, PropShapes } from './props/shapes.js';
export type { Box, Cylinder, Polygon, Polyline, Primitive, Surface } from './props/primitives.js';

// Checks and outputs: what the CLI and the Studio show, print and export.
export { validatePose } from './anatomy/validate.js';
// What lies on the floor, by the rule of `validatePose`: whoever writes `contact` asks here and has no tolerance of its own.
export { touchingOf } from './anatomy/ground.js';
export { isSymmetric } from './anatomy/symmetry.js';
export {
  ISSUE_CODES,
  type AngleData, type AsymmetryData, type ClaimData, type ExpectData, type Finding, type GroundData, type Issue, type IssueCode, type IssueData, type NeckData, type OrderData,
  type Severity,
} from './anatomy/issue.js';
export {
  buildPrintableHtml, layoutGrid, layoutSheet, renderSheetPages, renderSvg,
  type GridOptions, type PagedLayout, type PaperSpec, type PlacedCell, type PlacedPose, type PlacedSection,
  type PrintedText, type RenderOptions, type SheetLayout, type SheetPageLayout, type Stand, type TeachingMarks, type WordsShown,
  type TextBlock, type TextLine,
} from './render/index.js';
export {
  KEYPOINT_FORMATS, toKeypoints, type Keypoint, type KeypointFormat, type KeypointOptions, type KeypointSet,
} from './standards/keypoints.js';

// Editing a pose: every change is an action for `reduce`. For the Studio, and for a program that poses a figure.
export {
  adjustJoint, blankPose, boneModeOf, borrowRegion, counterpart, defaultProp, dragLandmark, readJoint, reduce, roomToFigure,
  type AimChannel, type BodyRegion, type BoneMode, type DragLandmark, type DragOptions, type EditorAction, type FigureInput,
  type JointValueInput, type MetaPatch, type PropType, type RootField, type Sides,
} from './edit/index.js';

// One tap on a button: a joint turned by some degrees, with the feet that stand on the floor left there.
export { jointAngle, turnJoint, type JointAngle, type JointTurn } from './edit/index.js';

// One tap beside a finding of lint: a hand or foot that should be on the floor, and a joint beyond its range.
export { limitJoint, reachContact, type NoFixReason, type PoseFix } from './edit/index.js';

// One tap for a prop: it comes to the place where the asana has a use for it, and it goes again.
export { addProp, removeProp, type BodyProp } from './edit/index.js';

// What is different between two poses, as data: for an origin view, and to choose between two versions.
export {
  diffPoses, type ComparedFields, type FieldDifference, type JointDifference, type PoseDifference, type TurnDifference,
} from './edit/index.js';

// The poses on the way from one asana to the next: for a strip of frames, and for a figure that moves.
export { interpolatePose } from './edit/index.js';

// Editing a sheet, and putting the poses in that it names: for the Studio and for printing from the CLI.
export {
  addSection, addStep, blankSheet, carriedPoses, counterposeProblems, distinctPoses, duplicateStep, duplicateSteps, expandSheet, idInSheet,
  moveSection, moveStep, moveSteps, placeBeside, placeGroupBeside, placePose, placePoseEntry, poseFinder, removeSection, removeStep,
  removeSteps, renameSection, repeatSection, replaceStep, resolveSheet, resolveVariation, samePose, sidelessSteps, stepAt, uniqueId,
  type NamedSteps, type PlacedEntry, type PoseFinder, type PoseLibrary, type PoseShelf, type PoseSources, type ReadFrom, type ResolvedSheet,
  type BaseSources, type SheetSection, type SheetStep, type SidelessStep, type StepPlace,
} from './sheet/index.js';
export { poseOfStep, usedPoseIds, type DrawnStep, type ExpandedStep } from './format/index.js';

// A sheet for a link or for a file, and the drawings it was made with: for sharing, and for the choice between an old and a new one.
export { missingVersions, outdatedPins, packSheet, setPins, type ExactPin, type OutdatedPin, type Packing, type PoseChange } from './sheet/index.js';

// Taking sheets apart, putting them together and comparing two of them: for remixing in the Studio.
export {
  diffSheets, insertSections, swapPose,
  type ChosenSection, type InsertPosition, type FieldChange, type PartDifference, type SectionFields, type SheetDifference, type SheetFields, type StepFields,
} from './sheet/index.js';
