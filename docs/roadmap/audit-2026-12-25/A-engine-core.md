# Audit A - Engine core and file format

Scope read completely: `src/core` (10 files), `src/model` (7), `src/anatomy` (3), `src/solve.ts`, `src/library/index.ts`, `src/standards/keypoints.ts`, `src/index.ts`, `docs/AUTHORING.md`, `tests/{core,model,anatomy,library,standards}`. Paths are relative to `/Users/franzenzenhofer/dev/asanakit`. Read-only probes (parser, solver, TS export count) ran from the scratchpad; no tests, typecheck, lint or build.

## Summary

1. The parser silently drops unknown keys: `upperArmL: { abducton: 90 }` parses to `{}`, `conact:` and `figure.joint:` are accepted. For a "forever" format this is the most dangerous defect.
2. Mirroring swaps only `figure`, not `contact`, `annotations` or `props`: 28 of 108 yoga poses fail lint when mirrored (40 `contact-off-ground` errors), and 9 of those are mirrored by bundled sequences today.
3. `rom.ts` labels are wrong for two joints (clavicle flex/abduct swapped; ankle abduct called eversion/inversion but it is toe-out). The editor shows these words to users.
4. Lint enforces only knee/elbow flexion, neck, ground and contact. Shoulder flex 300, spine flex 200, hip abduct -170 pass with zero issues, although `rom.ts` claims the validator reads the table.
5. Version handling is one `z.literal(2)` shared by pose, sequence and sheet; no `kind` field, no migration hook. The editor deletes an unreadable draft (`editor/app/state/persist.ts:32-35`).
6. Core math, rig, solver, anatomy and model parsing are already Node/DOM/WASM free. Only `model/load.ts` and `library/index.ts` in my area import Node; the root `src/index.ts` is not browser-safe because it re-exports them plus viewer, raster and export3d.
7. Dependency direction is violated inside the format: `model/sheet.ts:2` imports `render/styles.ts`; `model/schema.ts:2` imports `anatomy/muscles.ts`, which mixes vocabulary with drawing geometry.
8. `src/index.ts` exports 201 symbols (128 values, 73 types); the editor, CLI, viewer and scripts together use 72 of them. The editor bypasses the index and deep-imports 16 engine modules.
9. Runtime deps here are only `zod`, `yaml`, `gl-matrix`. gl-matrix is about 90 lines of wrappers and is trivial to replace; its `rotationTo` still computes in Float32 despite the Float64 override.
10. There is no serializer, canonical form or content hash in the engine; YAML writing lives in the app (`editor/app/state/serialize.ts`). `extends` and `derivedFrom` need that first.

## Inventory

- `src/core` (811 lines): `types.ts` (ids, BoneDef, KinematicPose, Skeleton), `rig.ts` (21-bone data plus mirroring), `joints.ts`, `skeleton.ts` (FK, landmarks, handles), `camera.ts` (presets), `head.ts`, `quat.ts`/`vec3.ts`/`vec2.ts` (gl-matrix wrappers), `angles.ts`. Out: gl-matrix only.
- `src/model` (531): `schema.ts` (315, pose and sequence schema, JSON Schema), `sheet.ts`, `steps.ts` (side expansion, mirror), `pose.ts` (figure mirroring), `parse.ts` (YAML to zod, `PoseParseError`), `load.ts` (Node), `index.ts` barrel (excludes load). Out: zod, yaml, anatomy, core, render (sheet only).
- `src/anatomy` (581): `muscles.ts` (19 muscles plus view-dependent drawing offsets), `rom.ts` (ranges and words), `validate.ts` (lint).
- `src/solve.ts` (23): async solve with lazy `import('./physics/settle.js')`.
- `src/library/index.ts` (70): Node filesystem loader and sequence expansion.
- `src/standards/keypoints.ts` (169): MediaPipe-33 / COCO-17 export. Used by CLI export only.
- `docs/AUTHORING.md` (248). Tests in scope: 1,108 lines in 13 files.
- Data: 121 poses (108 yoga, 13 surf), 4 sequences. All 121 use `world`, 10 use `joints`, 0 use `mirror`, `physics: settle`, `annotations` or `source`; 121 have `english`; 1 is `grounded: false`.

## Findings

### 1. Purity

Node imports in scope (command: grep of all non-relative imports in `src`):
- `src/model/load.ts:1` `node:fs/promises`, `:2` `node:path`
- `src/library/index.ts:1` `node:fs/promises`, `:2` `node:path`, `:3` `node:url` (and `import.meta.url` at `:13`)

Indirectly impure through `src/index.ts`: `:12` load.ts, `:19` library, `:14` render (`render/raster.ts:1` `@resvg/resvg-js` native, `:2` `svgo`), `:15` three, `:16` export3d (GLTFExporter plus `shims.ts` which installs a FileReader global), `:17` viewer (`viewer/html.ts:1` `node:fs`).
`src/solve.ts:21` dynamically imports physics (WASM `@dimforge/rapier3d-compat`, `physics/world.ts:7`); static graph is clean, but a bundler still includes the chunk and `solve.ts` makes "core" depend on "physics".
No DOM globals in scope. Global side effect: `glMatrix.setMatrixArrayType(Array)` in `core/vec3.ts:14` and `core/vec2.ts:13` mutates the shared gl-matrix module for the whole host app.

### 2. Dependencies and duplicate math

- `zod` (4.x): `model/schema.ts`, `model/sheet.ts`, `model/parse.ts:2` (types); also used directly by the app (`poseSchema.safeParse` in `editor/app/state/serialize.ts`, `propSchema`, `sheetSchema`). Deep: all types are `z.output<>`, JSON Schema comes from `z.toJSONSchema`. Replacing is hard. Recommendation: keep, but confine to `format/` and stop exporting schema objects; export own TS types plus `parse*`/`validate*`.
- `yaml`: one call in the engine (`model/parse.ts:36`), more in the app (`serialize.ts`, `persist.ts`). Easy to isolate behind `format/yaml.ts` (parse and stringify).
- `gl-matrix`: `core/quat.ts:6`, `vec2.ts:9`, `vec3.ts:10`. All use is behind these three files, so replacement is easy (about 25 functions). Problem measured: `rotationTo` allocates its temp vectors at module load, before the Float64 override, so world-aimed bones (all 121 poses) carry about 2e-8 error (probe: error `[2.1e-8, -1.2e-8, -1.9e-10]`). The "Float64" comment is only partly true and depends on import order.
- `culori`: 0 hits in `src editor scripts viewer-src`.
- Math duplicated next to gl-matrix: `physics/settle.ts:36-51` `quatOf` re-implements `rotationTo` with hand-rolled cross/dot; `core/angles.ts` `interiorAngle` hand-rolls dot/length; `boundsOf` 3D is written twice identically (`core/skeleton.ts:156`, `physics/settle.ts:60`), a 2D variant in `render/camera.ts:54` and `render/project.ts:24`.

### 3. Pose format v2 (complete)

Pose (`model/schema.ts:228-263`):
- `asanakit`: literal 2, required. `id`: kebab slug, required. `name`: min 1, required.
- `sanskrit?`, `english?`, `discipline` (`yoga|surf|other`, required), `family?` (free string), `difficulty?` (int 1-5), `description?`
- `tags` `[]`, `cues` `[]`, `drishti?` (free string), `breath?` (`inhale|exhale|hold|free`)
- `figure` (prefault `{}`), `camera` (`'front'`), `physics` (`none|settle`, `none`), `contact` (landmark ids, `[]`), `props` `[]`, `annotations` `[]`, `muscles {engaged: [], stretched: []}`, `source?`

Figure (`:94-113`): `mirror` false, `grounded` true, `root {position [0,0,0], yaw 0, pitch 0, roll 0, scale 1 (positive)}` (yaw/pitch/roll unbounded), `joints` `{}` (partial record over 21 bone ids), `world` `{}` (partial record to `{azimuth 0 [-360,360], elevation 0 [-90,90], twist? [-360,360]}`). Rules: a bone may not be in both `joints` and `world`; `elevation ±90` with non-zero azimuth is rejected.

Joint value: number [-360,360] (pure flex) or `{flex?, extend?, abduct?, adduct?, twist?, externalRotation?, internalRotation?}`; antonym pairs rejected (`:22-28`). Note: the object is not strict (finding 7a).

Camera (`:71-80`): one of 8 presets, or `{azimuth 0 [-360,360], elevation 0 [-90,90], roll 0 [-180,180]}`.

Annotations (`:141-183`), all with `label?`, `color?` (free string): `angle {at, from, to: landmark; radius 0.06}`, `line {from, to: anchor; dashed true; extend 0}`, `plumb {at; dashed true}`, `arrow {from, to; curve 0}`, `label {at; text; offset [0.08,0.04]}`, `point {at}`. `anchor` = landmark id or raw `[x,y]` picture-plane point (`:16`), which is camera-dependent and is not mirrored.

Props (`:185-226`): `ground {y 0, width 1.6}`, `mat {at [0,0] (x,z), y 0, width 0.38, length 1.35, thickness 0.006, yaw 0}`, `block {at, rotation 0, width 0.22, height 0.12}`, `strap {from, to, sag 0.02}`, `wall {x -0.9, facing left}`, `surfboard {under [], at?, rotation 0, length 1.15, width?, thickness 0.024, offset [0,-0.03]}`, `wave {amplitude 0.35, length 3, y -0.15, breaking true, facing right}`.

Sequence (`:292-299`): `asanakit`, `id` (regex, no message), `name`, `tradition?`, `description?`, `sections []`.
Section (`:284`): `name`, `steps` (required).
Step (`:275-282`): `pose` (id), `label?`, `breath?`, `count` 1 (positive int), `side` (`left|right|both|none`, `none`), `note?`.
Sheet (`model/sheet.ts:16-35`): `asanakit`, `id`, `name`, `description?`, `paper` (`a4|letter`, a4), `orientation` (portrait), `columns` 4 [1,8], `style` (render style id, `stick`), `show {sanskrit true, breath true, numbers true, cues false}`, `header?`, `footer?`, `sections []`, `poses []` (full inline poses, each with its own `asanakit: 2`).

Surf-specific or discipline-only: `discipline` itself; props `surfboard` AND `wave` (PLAN.md names only the surfboard); family values `riding, trim, turning, waiting, aerial, transition` (surf data) and `paddling` (editor list); the description of `family` ("inside a discipline"); `BOARD_WIDTH_RATIO` (`props/geometry.ts:84`).
`discipline: other`: accepted by the schema, offered by the editor (`meta-panel.tsx:37-40`), accepted by CLI `list -d`, but has no chip in the app (`library-page.tsx:10` `['yoga','surf']`), no bundled pose uses it, and nothing else branches on it. Delete the whole field.

Implicit semantics not written down: `side: left` renders the pose as authored and `side: right` mirrors it (`steps.ts:28`), so every asymmetric pose is assumed to be authored as its left side; whether the data honours that is not checked.

### 4. Single source of truth violations

1. Format version: `model/schema.ts:7` vs literal `2` at `editor/app/state/doc.ts:14`, `sheet-doc.ts:12` and `:84`, placeholder `export-menu.tsx:147`; two different error messages (`schema.ts:9`, `sheet.ts:6`).
2. Clavicle channel meaning: `core/rig.ts:53` ("flex swings the shoulder forward, abduct shrugs it up") and `docs/AUTHORING.md` movement table vs `anatomy/rom.ts:100-103` (flex = Elevation/Depression, abduct = Protraction/Retraction). Probe: flex 20 moves the shoulder +z 0.034 (forward), abduct 20 moves it +y 0.034 (up). rom.ts is wrong.
3. Ankle abduct: `core/rig.ts:66` ("positive abduct turns the toes out") and AUTHORING ("foot turnout: footL abduct") vs `rom.ts:94` (Eversion/Inversion). Probe: toe moves +x 0.029. rom.ts is wrong.
4. Twist exists on every bone in the rig and format, but `rom.ts` declares no twist for knee, ankle, wrist, girdles; 2 authored channel values in 1 bundled pose are outside or absent in ROM.
5. Head centre: `core/head.ts:19` (0.55 along the bone) vs `core/skeleton.ts:93` (landmark `headCenter` = midpoint).
6. Heel: `standards/keypoints.ts:93` (0.35 x foot length behind ankle) vs `physics/settle.ts:32` `HEEL_LOCAL [0,-0.031,-0.03]`.
7. Bone lists: `core/types.ts:8-30` BONE_IDS, `core/rig.ts` 21 defs, `anatomy/muscles.ts` `BoneBase` union plus `TORSO_BONES`, `anatomy/rom.ts` ROM keys, `editor/app/editor/joint-panel.tsx:11-16` groups, AUTHORING "Bones you can angle", CLAUDE.md "21-bone". Type checking protects some, not the docs or app groups.
8. Landmarks: `types.ts:41-64`, `skeleton.ts:88-111`, AUTHORING list.
9. Breath enum: `schema.ts:244`, `schema.ts:278`, `steps.ts:8`, `editor/app/editor/meta-panel.tsx:95`, `editor/app/sheet/step-row.tsx:7` (omits `hold`).
10. Families: free string in the schema; `editor/app/editor/meta-panel.tsx:5` hardcodes 13. Data has 18 values; the list lacks `aerial, arm-support, prone, supine, turning, trim` and includes unused `paddling`.
11. Drishti: free string; data uses 8 values (nasagrai 60, hastagrai 10, padhayoragrai 10, urdhva 10, parsva 7, broomadhya 4, nabi-chakra 4, angustha-ma-dyai 3). No list anywhere, so typos pass.
12. Camera presets: `left/right/side` in `core/camera.ts:30-36` (`side` duplicates `right`), AUTHORING repeats names and the 6 degree value.
13. Props and annotations: schema vs AUTHORING "Reference" list vs `editor/app/editor/props-panel.tsx:53-77`.
14. Pose key order: `schema.ts` vs `editor/app/state/serialize.ts:5-11` (`POSE_KEYS`, `FIGURE_KEYS`).
15. Library walking: `library/index.ts:15-29`, `editor/vite-plugin-poses.ts:10-26`, `tests/editor/virtual-poses-node.ts`.
16. Slug regex three times: `schema.ts:232`, `:294`, `sheet.ts:18`.
17. Schema URL: `schema.ts:305`, `:312` (`asanakit.dev`); no sheet JSON Schema exists (`cli/commands/info.ts:105` prints the sequence schema for anything that is not `pose`).
18. Stale comments: `tests/library/library.test.ts:14-18` says the rig has a single spine bone.

### 5. Rig and solver

Pipeline: `parsePose` -> `resolveFigure` (`model/pose.ts:39`: applies mirror, drops mirror flag) -> `solveSkeleton` (`core/skeleton.ts:172`). Root quat = yaw * pitch * roll. For each bone in rig order: orientation = `parent.orientation * jointQuat` (twist, then abduct, then flex, about rest-frame axes) or, for `world`, `twist(target dir) * rotationTo(restDir, dir)`; start = parent start or end; end = start + orientation(dir * length * scale). Then landmarks from the `LANDMARK_AT` table, grounding, bounds. Optional `solvePose` adds Rapier settling.

`world` vs `joints`: `world` is absolute and ignores parent AND root yaw/pitch/roll; children inherit. Mirroring is exact: over all 121 poses the maximum mirrored landmark deviation is 1.1e-16.

Fragile or implicit:
- a. Unknown keys stripped (see finding 7a).
- b. The roll of a `world` bone is whatever the shortest arc from the rest direction yields. It is not defined by the format; at antiparallel targets it depends on gl-matrix's fallback axis (probe: down-to-up picks +z, up-to-down picks -z). A library swap or rig change of a rest direction silently changes children. v3 spec must define it mathematically. The degeneracy rule (`schema.ts:92-133`) only covers the exact pole.
- c. `grounded` translates the lowest bone END POINT to y=0 (`skeleton.ts:183`), ignoring head radius, muscle or limb thickness and props; it overwrites `root.position[1]`. With `grounded: true` the validator's `below-ground` and `no-ground-contact` can never fire.
- d. Contact is measured against `bounds.minY`, not y=0 (`validate.ts:233`), tolerance 0.035; contact does not influence solving; no balance or centre-of-mass check.
- e. `validatePose` lints the unsettled figure even for `physics: settle`.
- f. Mirroring does not cover `contact`, `annotations`, `props`, raw anchors (summary 2). 35 poses have asymmetric contact lists; 10 poses have side-specific anchors in props or annotations. `muscles` are side-less by design.
- g. ROM enforcement (summary 4): `validate.ts` imports only the hinge and cervical constants. Lint over the whole library yields 0 errors, 9 `cervical-bend` and 8 `cervical-rotation` warnings.
- h. Rig order matters ("parents precede children"); only checked by a runtime throw.
- i. `rig` is injectable in `solvePose`/render, but validate (`HINGES`), muscles, keypoints, head and settle assume the default bone ids. The `Rig` parameter is half an abstraction.
- j. Right-side rig bones are derived by regex `L$` (`rig.ts:72-74`); `pose.ts:6-10` swaps by last character L/R. Any future bone ending in a capital L or R would be swapped.

### 6. Versioning

Today: `z.literal(2)` in three schemas. A file with version 3 (newer app) gets "expected 2", with no hint to upgrade; version 1 gets "re-author". No document `kind`; type is inferred from the file extension only, so a pasted or shared YAML cannot say what it is. Sheets repeat the version in every inline pose.

A chain needs: (1) parse YAML to plain data; (2) read `asanakit` and `kind`; (3) if newer than supported, fail with "written by a newer asanakit, update"; (4) apply pure `migrate[n]: unknown -> unknown` steps that never import the current schema, recursing into sheet inline poses; (5) strict validation of the current version; (6) return document plus warnings (what was dropped). Golden files per version under `tests/format/golden/vN/` must parse forever. Callers that today bypass `parsePose` (`editor/app/state/persist.ts:16` casts raw YAML to `PoseSpecInput`; `validateInput` calls `poseSchema.safeParse`) must use the same entry point, and an unreadable draft must be kept, not removed.

`extends` plugs in between migration and validation: resolve on the AUTHORED document (`z.input`), never on the output, otherwise defaults in the child override the base. Merge: scalars replace; `figure.root` per key; `figure.joints`/`figure.world` per bone, and a child entry in one removes the base entry of that bone from the other; arrays (`contact`, `props`, `cues`, `tags`) replace; `null` deletes; cycle detection; needs a `resolve(id)` callback like `PoseResolver` (`steps.ts:38`), so the same function serves library, sheet inline poses and the app.
`derivedFrom` is inert metadata: `[{ id, hash: "sha256:<hex>", name?, author? }]`. Hash = SHA-256 over canonical JSON of the migrated, extends-resolved authored pose without `derivedFrom`/`source`. Canonical form and serializer must live in the engine; Web Crypto `crypto.subtle` works in browser and Node 20 (async).

### 7. Public API

`src/index.ts` is 20 `export *` lines: 201 symbols (128 values, 73 types), counted with the TypeScript checker (`scratchpad/a-api.mjs`). Used by editor, CLI, viewer-src and scripts: 72; unused by any of them: 129. Editor: 16 deep-imported modules; 6 names it needs are not exported by the index at all (`ROM, Range, Channel, channelsOf, isHinge, termFor` from `anatomy/rom.ts`). The package `exports` map only offers `.` and `./physics`, so an npm consumer cannot do what the editor does.
Entirely unused by consumers: all of `core/vec2`, `vec3`, `quat`, `angles`, `joints`, zod sub-schemas, SVG internals. No consumer uses `loadSequenceFile`, `loadSheetFile`.

Proposed `@asanakit/engine` surface (about 45 names):
- format: `FORMAT_VERSION, parsePose, parseSequence, parseSheet, serialize (new), resolveVariation (new), contentHash (new), FormatError, jsonSchema(kind)`; types `Pose, PoseInput, Sequence, Sheet, SheetInput, Step, Prop, Annotation, CameraInput`
- vocabulary: `BONE_IDS, LANDMARK_IDS, MUSCLES, MUSCLE_IDS, ROM, CAMERA_PRESETS, STYLES, STYLE_IDS, PAPER_IDS` plus their id types, `channelsOf, termFor, boneEndingAt, jointsOfBone`
- geometry: `solvePose (sync), Skeleton, resolveCamera`
- checks and outputs: `validatePose, Issue, renderSvg, expandSequence, expandSheet, layoutSheet, renderSheetPages, buildPrintableHtml, toKeypoints`
Three, GLB, physics, PNG, files go to their own packages. No `export *`.

### 8. Size and style limits (scope: core, model, anatomy, library, standards, solve, index; AST scan)

- Files over 200 lines: `src/model/schema.ts` (315), `src/anatomy/validate.ts` (251). `skeleton.ts` is exactly 200.
- Functions over 30 lines: `anatomy/validate.ts:153` `cervicalIssues` (49), `standards/keypoints.ts:135` `toKeypoints` (35), `core/skeleton.ts:46` `solveBone` (31). Schema object literals (`figureSchema` `:94-136`) are not functions but their `superRefine` callback is long-ish data plus logic.
- More than 4 parameters: none. Boolean parameters: none (boolean option `normalize` in `keypoints.ts:66`). TODO/FIXME: none. Commented-out code: none. Default exports: none.
- Magic numbers: `model/schema.ts:65-66,75-77` (±360, ±90, ±180 next to the named `MAX_JOINT_DEG`), `:147,175,186-224` (annotation and prop dimensions inline), `core/rig.ts:42-67` (bone lengths as literals, data), `standards/keypoints.ts:81-93` (face offsets), `:93` (0.35), `:115-118` (±55), `:96-102` (0.3), `:149` (1e-6), `anatomy/validate.ts:131` (1e-9), `anatomy/muscles.ts:84-112` (data table).
- Unused: `core/rig.ts:50` `LUMBAR_FRACTION` has no user in `src editor viewer-src`.

### 9. Error quality (real messages from the probe)

1. `figure.joints.shinL: Too big: expected number to be <=360` - usable.
2. `figure.joints.kneecapL: Invalid key in record` - no list of valid bones.
3. `camera: Invalid input` - useless (union); no presets, no object form named.
4. `contact.0: Invalid option: expected one of "hipCenter"|"waist"|...` - good, but does not echo the received value.
5. `figure.joints.spine: "spine" is given in both "joints" and "world". A world direction overrides the joint entirely, so the joint value would be silently ignored - give one or the other.` - excellent, the model for all others.
6. `asanakit: Unsupported "asanakit" format version (expected 2). Format 1 was the retired 2D era; re-author the figure in 3D (see docs/AUTHORING.md).`
- Worst: no message at all for misspelled keys (finding 7a). Range and antonym errors inside a joint object are precise (`figure.joints.shinL.flex: Too big...`, `"flex" and "extend" name the same axis`), but a wrong type (`{ flex: "a" }`) gives only `figure.joints.shinL: Invalid input`. YAML errors carry line/column; schema errors do not. No "did you mean".
- Lint messages are very good (`validate.ts:97-103, 160-200`) but `contact-off-ground` does not say how to fix or name the bone (`boneEndingAt` could).

Finding 7a (summary 1): all `z.object` calls in `schema.ts`/`sheet.ts` are non-strict; emitted JSON Schema contains 0 `additionalProperties: false`, so editors do not flag typos either.

### 10. Test gaps

No test matches (grep over `tests/`): `loadPoseFile`, `loadSequenceFile`, `loadSheetFile`, `PoseParseError`, duplicate-id errors, `sequenceJsonSchema`, `mirrorPose` against lint (would have caught summary 2), the `joints`+`world` conflict, the pole-azimuth rejection.
Weak: no unit test for `core/joints.ts` or `core/vec3.ts` (indirect only); ROM words for clavicle and ankle abduct are untested against the solver (hence summary 3); no test that unknown keys are rejected; no golden test for solved skeleton or SVG bytes in scope (`library.test.ts` only checks `</svg>`); no property tests; no test that `side: right` of every pose stays lint-clean; `rom.test.ts:728-736` checks hinge extremes only; no round-trip parse -> serialize -> parse. `integrity.test.ts:17` asserts surf count and will break in E1.

### 11. Library loader

`library/index.ts`: path = `../../poses` from the compiled file (`:13`), recursive `readdir`, regex on `.pose.(yaml|yml|json)` / `.seq.*`, other files silently ignored, duplicate ids throw, no filename = id check, no sheet loading, first parse error aborts everything. The app does it a second way: Vite plugin `virtual:asanakit-poses` embeds raw YAML and parses all 121 files at runtime (`editor/app/state/library.ts:18-30`); tests do it a third way.

For a data package: `packages/library` has the YAML files plus a build step that writes `dist/index.js` exporting `poses: readonly {file, text}[]` and `sequences` (plus one `.d.ts`), importable in browser, Node and any bundler; no `fs`, no plugin. The engine gets one pure function `buildLibrary(files, {parse}) -> {poses, sequences, problems}`. The CLI keeps a small `loadDirectory(root)` for `--lib`. Delete the Vite plugin, the virtual module, its `.d.ts`, the vitest alias and the test stand-in. `package.json` `files`/`exports` must expose raw YAML too (today `poses/` ships but is not in `exports`).

## Ticket proposals

1. **A1 (E0, S) Characterization goldens for the solver.** Goal: freeze landmarks of all yoga poses, plain and mirrored, rounded to 6 decimals. Why: needed before any math or format change. Files: `tests/goldens/solve.test.ts`, `tests/goldens/landmarks.json`. Steps: write generator plus test. Proof: `npx vitest run tests/goldens`. Deps: none. Coordinate with the render-goldens ticket.
2. **A2 (E1, M) Remove `discipline`, `surfboard` and `wave` from the v2 code.** Files: `src/model/schema.ts`, `src/props/geometry.ts`, `src/render/props.ts`, `src/three/props.ts`, `src/cli/commands/info.ts`, `editor/app/{state,editor,library}`, `docs/AUTHORING.md`, `tests/library/integrity.test.ts`, `tests/anatomy/rom.test.ts`, `tests/model/pose.test.ts`, all pose YAML (drop the line). Note: the v2->v3 migration (A8) must still accept and drop these. Proof: `npm run verify` and `grep -rniE "surf|discipline" src editor tests poses docs/AUTHORING.md` returns only migration code. Deps: A1.
3. **A3 (E4, S) Fix ROM labels and prove every word against the solver.** Files: `src/anatomy/rom.ts`, `tests/anatomy/rom-direction.test.ts`. Steps: swap clavicle labels and ranges as appropriate, rename ankle abduct to toe out / toe in; table-driven test that moves each bone/channel by +10 and asserts the direction. Proof: that test. Size S.
4. **A4 (E5, M) Mirror the whole pose.** Goal: `mirrorPose` swaps `contact`, annotation and prop anchors, wall facing, mat position and yaw, raw points. Files: `src/model/steps.ts`, `src/model/pose.ts` (move to `mirror.ts`), `src/core/types.ts` (one `mirrorId`, reuse in `rig.ts`), `tests/model/mirror.test.ts`. Proof: every yoga pose lints without errors when mirrored; mirror twice is identity. Deps: A1. Also document "poses are authored as the left side" and add a data check (E6).
5. **A5 (E4, M) Strict schemas.** Goal: unknown keys are errors. Files: `src/model/schema.ts`, `sheet.ts`, tests. Proof: tests for `abducton`, `conact`, `figure.joint`; bundled library still loads; JSON Schema has `additionalProperties: false`. Must land before v3 freeze.
6. **A6 (E4, M) Errors an AI can act on.** Goal: every schema error states path, line, received value, allowed values and nearest match. Files: `src/model/parse.ts`, new `src/model/errors.ts`, `tests/model/errors.test.ts` (snapshot of the 10 probe cases; use `yaml` `parseDocument` for line numbers; flatten union issues). Deps: A5.
7. **A7 (E3, M) Written v3 spec.** Goal: `docs/spec/format-v3.md` defining coordinates, rotation order, `world` roll (mathematically, not "what gl-matrix does"), grounding, contact, mirroring, sides, `kind`, `extends`, `derivedFrom`, hash canonicalisation, unknown-key policy, extension namespace (`x-`). Proof: every field of the schema appears in the spec (small test). Size M.
8. **A8 (E3, M) Migration chain and `kind`.** Files: new `src/format/{version,migrate,v2-to-v3}.ts`, `parse.ts`, `tests/format/golden/v2/*`. Steps as in finding 6; newer-version message; migration returns warnings. Proof: every file of tag `archive/pre-yoga-only` (yoga) parses through the chain to the same landmarks as A1. Deps: A2, A5, A7.
9. **A9 (E3, S) App uses the single parse entry and never deletes a draft.** Files: `editor/app/state/{persist,doc,sheet-doc,serialize}.ts`, `export-menu.tsx`. Use `FORMAT_VERSION`; keep the unreadable draft under a backup key. Proof: `tests/editor/state.test.ts` case with a v2 draft. Deps: A8.
10. **A10 (E3, M) Canonical serializer and content hash in the engine.** Files: new `src/format/{serialize,hash}.ts`; delete key lists in the app. Proof: parse -> serialize -> parse identity for all poses; stable hash golden. Deps: A8.
11. **A11 (E3, M) `extends` variations.** Files: `src/format/extends.ts`, schema, tests (override, delete with null, cycle, missing base, joints/world switching). Deps: A8, A10.
12. **A12 (E3, S) `derivedFrom` provenance** field plus `fork(pose, newId)` helper. Proof: hash of parent recorded and verifiable. Deps: A10.
13. **A13 (E3, S) JSON Schemas for pose, sequence, sheet as committed build artifacts** on an owned host; one URL constant; CLI `schema` rejects unknown names. Proof: test that committed files equal generated ones. Deps: A8.
14. **A14 (E2, S) Format no longer imports render.** Move style ids and paper ids to `format/`; `render/styles.ts` types its table as `Record<StyleId, Style>`. Split `anatomy/muscles.ts` into ids/names (vocabulary) and drawing geometry. Files: `src/model/sheet.ts`, `render/styles.ts`, `render/paper.ts`, `anatomy/muscles.ts`. Proof: dependency-cruiser rule.
15. **A15 (E4, M) One vocabulary module.** Breath, side, family, drishti, slug regex, camera presets as const arrays; family and drishti become enums in v3 (drishti: the 8 values in data plus the classical ninth, name to be taken from a cited source); app lists derived. Proof: grep shows one definition; library parses. Deps: A7, A2.
16. **A16 (E4, M) Lint full ROM.** Files: `src/anatomy/validate*.ts` (split into `hinges.ts`, `neck.ts`, `ground.ts`, `rom-check.ts`). Check authored `joints` against ROM, and for `world` bones derive local angles (decompose); warnings outside range, errors far outside. Proof: tests for the 300 degree shoulder. Deps: A3. Size M (split into two tickets if decomposition proves L).
17. **A17 (E4, M) Replace gl-matrix with `core/math.ts`** (Float64, own `rotationTo` with the spec'd fallback axis; reuse it in `settle.ts`, single `boundsOf`). Proof: A1 goldens within 1e-6; `grep -r gl-matrix src` empty. Deps: A1, A7. If goldens of SVG bytes move, regenerate once, deliberately.
18. **A18 (E4, S) One head and one heel definition** in `core/`, used by skeleton, keypoints, settle. Deps: A1.
19. **A19 (E2, M) Public API with explicit exports and an API report.** Files: `packages/engine/src/index.ts`; editor imports rewritten; remove 129 unused exports. Proof: API report test; `grep "@asanakit/" apps` only shows package roots. Deps: workspace ticket.
20. **A20 (E2, M) `packages/library` as data package** with generated JS module and `buildLibrary`. Files: `poses/**`, `src/library/index.ts`, `editor/vite-plugin-poses.ts` (delete), `tests/editor/virtual-poses-node.ts` (delete), `vitest.config.ts`. Proof: browser build and Node test load the same count. Deps: workspaces.
21. **A21 (E2, S) Pure boundary.** `load.ts` and directory loading move to `cli`; `solvePose` becomes sync in the engine, settling becomes `settleSkeleton` from `physics`. Proof: dependency-cruiser forbids `node:` in engine. Deps: workspaces.
22. **A22 (E4, M) Property tests** (mirror symmetry, bone length preservation, grounding min y = 0, serialize round-trip, migration idempotence). Files: `tests/property/*`. Dev dependency `fast-check`.
23. **A23 (E10, S) Regenerate AUTHORING vocab lists from code** (bones, landmarks, cameras, props, muscles) with a drift test.

## Open questions the code cannot answer

1. Do v2 files have to load after 1.0? PLAN says migration v2 -> v3; recommended: yes, ship it (cheap), drop surf fields with a warning; reject surf-only documents never, just strip.
2. Unknown keys in v3: recommended reject, with an `x-*` namespace preserved untouched for third parties. Forward compatibility comes from the version number, not from tolerance.
3. Should `world` directions stay independent of `root.yaw`? Today turning the figure with `root.yaw` does not turn world-aimed bones, so "rotate the whole asana" does not work with 121 world-authored poses. Recommended: decide in the v3 spec that `world` is in the figure's root yaw frame (migration is trivial if root yaw is 0; check each pose with non-zero yaw). Changing it after 1.0 is impossible.
4. Schema host: `asanakit.dev` ownership not checked. Recommended: a `franzai.com` or `lalo.li` subdomain that is already owned.
5. Family and drishti as closed enums would block teachers' own categories. Recommended: closed drishti, open `family` with a recommended list exported as data.
