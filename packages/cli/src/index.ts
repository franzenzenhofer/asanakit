/**
 * The public API of `@franzenzenhofer/asanakit`: one install for a program in Node that reads, checks, draws, edits
 * and exports asanas.
 *
 * It hands on what the engine exports, group by group, but for one group: the body as a solid is for packages that
 * build another output on the engine, and they take `@franzenzenhofer/asanakit-engine` itself. `api.md` lists it all.
 */

// Documents: text in, a checked document out, and back.
export {
  applyVariation, completePose, completeSheet, contentHash, DOCUMENT_KINDS, extractVariation, fork, forkVariation, FormatError, isPin, isVariation,
  jsonSchema, mirrorPose, parseAnyPose, parseAuthoredPose, parseAuthoredSheet, parseDocument, parsePose, parseSheet, placesIn, readBundle,
  serializeDocument, serializePose, serializeSheet, writeBundle,
  type AnyDocument, type AnyDocumentInput, type AnyPose, type BackupSpec, type BackupSpecInput, type Bundle, type CollectionSpec, type CollectionSpecInput,
  type ContentHash, type DocumentKind, type DocumentOf, type DocumentRef, type EmbeddedPoseInput, type EmbeddedVariationInput, type HistoryField,
  type Origin, type OwnDocument, type PosesByHash, type PoseEntryInput, type PosePin, type PoseSpec, type PoseSpecInput, type Prop, type SectionSpec, type SheetSpec, type SheetSpecInput,
  type Expectation, type RelationId, type LimitKey,
  type Allowed, type Fault, type Locate, type Mismatch, type Path, type Place, type Problem, type ProblemCode, type ProblemData,
  type SyntaxReason, type UnknownWord, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';

// The words a document may use, with their names and limits.
export {
  BODY_SIDES, BONE_IDS, BREATHS, CAMERA_PRESET_IDS, CAMERA_PRESETS, channelsOf, DEFAULT_STYLE_ID, DRISHTI_IDS, DRISHTIS, FONT,
  isCameraPresetId, isHinge, isStyleId, JOINT_AXES, jointName, LANDMARK_IDS, MUSCLE_ENTRIES, MUSCLE_IDS, muscleAndSide, muscleEntry, muscleName, MUSCLES, namedSides, ORIENTATIONS, PAPER_IDS, PAPERS,
  rangeAt, RECOMMENDED_FAMILIES, ROM, STEP_SIDES, STYLE_IDS, STYLE_NAMES, STYLES, termFor, FAR_OUTSIDE_DEG, RELATION_IDS, RELATION_LIMITS,
  type RelationLimit,
  type BodySide, type BoneBase, type BoneId, type BoneRom, type Breath, type CameraPresetId, type Channel, type DrishtiId, type FontFace,
  type JointAxis, type LandmarkId, type MovementWords, type MuscleDef, type MuscleEntry, type MuscleId, type MuscleOnSide, type MusclePiece, type MuscleSide, type Orientation, type PaperId, type Range,
  type StepSide, type Style, type StyleId, type StyleOverride,
} from '@franzenzenhofer/asanakit-engine';

// Poses and sheets from files: the bundled ones, a folder of one's own, or texts that are already read.
export { bundledLibrary, loadLibrary, loadPoseFile } from './load.js';
export {
  buildWholeLibrary, isLibraryFile, libraryListing, readLibrary,
  type BuiltLibrary, type Library, type LibraryEntry, type LibraryFile, type LibraryListing, type LibraryProblem,
  type ListedPose, type ListedSheet,
} from '@franzenzenhofer/asanakit-engine';

// The solved figure, and the camera that looks at it.
export {
  boneEndingAt, jointsOfBone, resolveCamera, solvePose,
  type BoneDef, type BoneGroup, type BoneSegment, type Bounds3, type CameraAngles, type CameraInput,
  type JointRotation, type Quat, type Rig, type Side, type Skeleton, type Vec3,
} from '@franzenzenhofer/asanakit-engine';

// Checks and pictures. A PNG needs native code, so only this package can draw one.
export {
  buildPrintableHtml, drawnLandmarks, ISSUE_CODES, isSymmetric, KEYPOINT_FORMATS, layoutGrid, layoutSheet, projectLandmarks, renderSheetPages, renderSvg,
  toKeypoints, touchingOf, unproject, validatePose,
  type AngleData, type AsymmetryData, type ClaimData, type ExpectData, type Finding, type GridOptions, type GroundData, type Issue, type IssueCode, type IssueData,
  type Keypoint, type KeypointFormat, type KeypointOptions, type KeypointSet, type NeckData, type OrderData, type PagedLayout, type PaperSpec,
  type PicturePoint, type PlacedCell, type PlacedPose, type PlacedSection, type PrintedText, type RenderOptions, type Severity,
  type SheetLayout, type SheetPageLayout, type Stand, type TextBlock, type TextLine,
} from '@franzenzenhofer/asanakit-engine';
export { renderPng, type PngOptions } from './raster.js';

// The pages of a sheet, or any pictures, as the bytes of one PDF. `readFontFile` is what gives it the font in Node.
export { sheetToPdf, svgToPdf, type PdfOptions, type ReadFont, type SheetPdf, type SheetPdfOptions } from '@franzenzenhofer/asanakit-pdf';
export { readFontFile } from './fonts.js';

// 3D: model files, and pages with the viewer. `readViewerBundle` gives the script that such a page carries.
export { exportGlb, exportGltf } from '@franzenzenhofer/asanakit-three/node';
export {
  buildShowcaseHtml, buildViewerHtml,
  type FigureSceneOptions, type PageOptions, type ShowcaseEntry, type ShowcasePageOptions, type ViewerPageOptions,
} from '@franzenzenhofer/asanakit-three';
export { readViewerBundle } from './viewer-bundle.js';

// Editing a pose: every change is an action for `reduce`.
export {
  adjustJoint, blankPose, boneModeOf, borrowRegion, counterpart, defaultProp, dragLandmark, readJoint, reduce, roomToFigure,
  type AimChannel, type BodyRegion, type BoneMode, type DragLandmark, type DragOptions, type EditorAction, type FigureInput,
  type JointValueInput, type MetaPatch, type PropType, type RootField, type Sides,
} from '@franzenzenhofer/asanakit-engine';

// What is different between two poses, as data.
export {
  diffPoses, type ComparedFields, type FieldDifference, type JointDifference, type PoseDifference, type TurnDifference,
} from '@franzenzenhofer/asanakit-engine';

// The poses on the way from one asana to the next: for a strip of frames, and for a figure that moves.
export { interpolatePose } from '@franzenzenhofer/asanakit-engine';

// A sheet for a link or for a file, and the drawings it was made with.
export {
  missingVersions, outdatedPins, packSheet, setPins, type ExactPin, type OutdatedPin, type Packing, type PoseChange,
} from '@franzenzenhofer/asanakit-engine';

// Editing a sheet, and putting the poses in that it names.
export {
  addSection, addStep, blankSheet, carriedPoses, counterposeProblems, distinctPoses, duplicateStep, expandSheet, idInSheet,
  moveSection, moveStep, placeBeside, placePose, poseFinder, removeSection, removeStep, renameSection, replaceStep,
  poseOfStep, resolveSheet, resolveVariation, samePose, sidelessSteps, stepAt, uniqueId, usedPoseIds,
  type DrawnStep, type ExpandedStep, type NamedSteps, type PoseFinder, type PoseLibrary, type PoseShelf, type PoseSources, type ReadFrom,
  type ResolvedSheet, type BaseSources, type SheetSection, type SheetStep, type SidelessStep, type StepPlace,
} from '@franzenzenhofer/asanakit-engine';
