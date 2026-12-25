# Audit D: web app "asanakit Studio" (editor/, tests/editor, deploy path)

Read-only audit, 2026-12-25. All files under `editor/app`, `editor/index.html`, `editor/public/{llms,robots}.txt`, both Vite files, `editor/tsconfig.json`, `tests/editor` and the engine files the app leans on were read. No test, typecheck, lint, build or dev server was run. Two read-only probe scripts in the scratchpad (`dweb_scan.mjs`, `dweb_probe.mts`) produced the counts marked "probe". The live site was not opened (not checked). Paths are relative to `/Users/franzenzenhofer/dev/asanakit`; `app/` means `editor/app/`.

## Summary

1. The working SHEET is never persisted: only the pose draft is (`app/state/persist.ts:7-36`), `sheet` is a plain in-memory signal (`app/state/sheet-doc.ts:18`). A reload loses the sheet.
2. A teacher can effectively keep only ONE self-made sheet: a blank sheet always has id `my-sheet` (`sheet-doc.ts:12-16`), renaming changes only `name`, Save replaces by id (`collection.ts:61-64`).
3. Saved poses collide by id too (`my-asana`, `<pose>-variation`), and fork, import, share link and "New blank pose" overwrite the draft without asking (`doc.ts:98-103`).
4. Combining or adapting sheets does not exist: one sheet in memory, no merge, no cross-section move, and `selfContained()` drops a colleague's inline poses (`sheet-builder-page.tsx:95-99`).
5. The app imports 16 engine modules by deep path, 62 import statements in 27 of 49 files. The public root `src/index.ts` cannot be used instead: it re-exports Node-only code and does not export `anatomy/rom`.
6. Pose editing maths (`state/actions.ts`, `state/joints.ts`) and sheet operations (`state/sheet-doc.ts`) are engine logic living in the app; switching a bone to "World" yields an invalid pose in 13 of 734 bone switches on the bundled poses (probe) and drops twist.
7. Storage is raw localStorage with unvalidated `JSON.parse` at module load, no version, no backup/export-all, no `navigator.storage.persist()`: one corrupt value means a permanent white screen.
8. Rule violations: 3 `:hover` rules, 1 `prefers-reduced-motion` block, 35 places with text below 16px. No dark theme, no links at all.
9. Tests: 2 files, 14 test cases, no mocks, nothing on sheets, persistence, share, router or any UI; `tests/editor/virtual-poses-node.ts` is used by no test.
10. Deploy is `vite build` plus `wrangler pages deploy ... --commit-dirty=true` with no gates and no check that the tree is pushed; `registerSW.js` is loaded without a content hash.

## Inventory

4,895 lines / 202,756 bytes over `editor/` plus `tests/editor` (`wc`, includes 2 PNG icons and robots.txt). 49 `.ts/.tsx` code files in `editor/` (probe).

Entry: `index.html` (70 lines, meta + inline white-screen guard), `app/main.tsx`, `app/router.ts`, `app/recover.ts`.
Shell/UI: `ui/app-shell.tsx`, `ui/sheet.tsx` (bottom tool panel), `ui/slider-row.tsx`, `ui/icons.tsx`.
Library: `library/{library-page,pose-card,pose-detail}.tsx`, `state/library.ts`.
Editor: `editor/{editor-page,canvas2d,canvas3d,hit-targets,lint-chips,joint-panel,pose-panel,props-panel,muscles-panel,meta-panel,export-menu}`, `three/{viewer,pick,glb}.ts`.
Sheets: `sheet/{sheet-builder-page,step-row,sheet-options,sheet-menu,pose-picker}.tsx`.
State: `state/{app,collection,kv,doc,actions,joints,history,serialize,persist,preview,layout,library,sheet-doc,entitlements}.ts`.
IO: `lib/{share,download,upload}.ts`. CSS: `styles/base.css` (89), `styles/components.css` (510).
Outgoing dependencies: engine via `@asanakit/*`, `yaml` (7 app files import it directly), `preact`, `@preact/signals`, `three`, virtual module `virtual:asanakit-poses`. Nothing in `src/` imports the app.

## 1. What the app does today

Routes (`app/router.ts:3-23`): `#/library` (default, also any unknown hash), `#/editor`, `#/sheet`, `#/pose/<id>` (detail modal over library), `#/p/<data>` shared pose, `#/s/<data>` shared sheet. Three tabs: Library, Editor, Sheets (`ui/app-shell.tsx:15-19`).

**Library** (`library/library-page.tsx`, `pose-card.tsx`, `state/library.ts`): text search over id, name, sanskrit, english, tags; chips All / yoga / surf; difficulty 1-5; family chips only after a discipline is chosen (`library-page.tsx:27,62`); "My poses" grid (hidden while searching or filtering by discipline, not affected by difficulty); all 121 poses parsed and thumbnails rendered synchronously on first view.

**Pose detail** (`library/pose-detail.tsx`): large figure, sanskrit, tags (discipline, family, difficulty, breath, drishti), description, cues; "Edit a copy" (bundled; id `<id>-variation`) or "Edit" (own); "Add to sheet" (appends to the LAST section of the in-memory sheet); "YAML" download; "Delete" (own only, no confirm). Unknown id renders nothing, no message.

**Editor** (`editor/editor-page.tsx`):
- Top bar: title, undo, redo, menu.
- Stage: 2D SVG (`canvas2d.tsx`, `hit-targets.ts`; tap selects a bone, repeat taps cycle) or 3D (`canvas3d.tsx`, `three/viewer.ts`, `three/pick.ts`; tap selects, drag a limb or joint knob aims it, drag empty space orbits, orbit writes the pose camera).
- Lint badge (`lint-chips.tsx`, `state/preview.ts`): schema errors plus anatomy errors/warnings.
- Camera bar: Front, Back, Left, Right, 3/4, Top, Under, angle readout.
- Panel tabs: **Joints** (`joint-panel.tsx`: bone picker, flex/abduct/twist sliders bounded by ROM, or World azimuth/elevation/twist; link both sides; reset; neighbouring joint toggles), **Figure** (`pose-panel.tsx`: root yaw/pitch/roll, camera presets and sliders, render style, joint dots, mirror), **Props** (`props-panel.tsx`: add/remove/adjust ground, mat, block, strap, wall, surfboard, wave), **Body** (`muscles-panel.tsx`: engaged, stretched, floor contact), **Info** (`meta-panel.tsx`: name, sanskrit, discipline, family, difficulty, description, cues, breath, drishti, tags).
- Menu (`export-menu.tsx`): Save to My poses; Download YAML / SVG / PNG / GLB; Copy share link; Upload `.pose.yaml`; New blank pose; paste-YAML import.
- No UI for: annotations, physics, root position, scale, grounded, english name, source.

**Sheets** (`sheet/sheet-builder-page.tsx`):
- Top bar: name input, Print, menu. Tabs: Poses / Layout / Pages.
- Poses (`step-row.tsx`): sections (add, rename, remove), steps with tap-to-cycle side and breath, count 1-10, move up/down within a section, remove; "Add pose" picker (`pose-picker.tsx`: own poses filtered by name, library capped at 40, `:23`).
- Layout (`sheet-options.tsx`): A4/Letter, portrait/landscape, 2-6 poses per row, style, show sanskrit/breath/numbers, footer. No UI for `show.cues`, `header`, `description`, step `label` and `note`, although the format has them (`src/model/sheet.ts:17-42`).
- Pages: the SVG pages of the print.
- Menu (`sheet-menu.tsx`): Print/PDF, Save, Copy share link, Download YAML, PNG per page, Upload `.sheet.yaml`, New empty sheet, Start from a sequence (4 bundled), My sheets (load, delete without confirm).

PWA: `vite.config.ts:27-57`, `recover.ts`, `index.html:20-66`.

## 2. Coupling to the engine

Command: `grep -rhE "from '@asanakit/" editor/app | sed ... | sort | uniq -c` = 62 import statements (no dynamic `import()` of `@asanakit`; `canvas3d.tsx` and `export-menu.tsx` lazy-load app files that pull in three) in 27 files, 16 modules:

- `model/index` 20: resolveFigure (3 uses/files), parsePose (9), PoseSpecInput (10), PoseSpec (6), propSchema (2), parseSheet (2), SequenceSpec (3), SheetSpecInput (4), PAPER_IDS, parseSequence, poseSchema, sheetSchema, SheetSpec
- `core/types` 11: BoneId, LandmarkId, BONE_IDS, LANDMARK_IDS, Skeleton
- `render/scene` 5: renderSvg
- `core/skeleton` 5: solveSkeleton, boneEndingAt, jointsOfBone
- `core/camera` 4: resolveCamera, CAMERA_PRESETS, CAMERA_PRESET_IDS, CameraAngles, CameraPresetId
- `render/styles` 3: STYLES, STYLE_IDS, StyleId
- `core/rig` 3: DEFAULT_RIG
- `anatomy/muscles` 3: MUSCLES, MUSCLE_IDS, MuscleId
- 1 each: `anatomy/rom` (ROM, channelsOf, isHinge, termFor, Channel, Range), `anatomy/validate` (validatePose, Issue), `model/schema` (Prop), `render/sheet-layout` (layoutSheet, SheetLayout), `render/sheet-page` (renderSheetPages), `render/printable` (buildPrintableHtml), `three/scene` (buildFigureScene), `export3d/gltf` (exportGlbBytes)

**Internals a public API should not expose** (recommendation):
- `DEFAULT_RIG` + `solveSkeleton` + `resolveFigure` composed by hand 3 times (`canvas3d.tsx:74`, `state/joints.ts:68`, `three/glb.ts:8`). The engine already has `solvePose` (`src/solve.ts:20`), which the app does not use.
- `poseSchema`, `sheetSchema`, `propSchema` (raw zod objects; `props-panel.tsx:80,90`, `doc.ts:22`, `serialize.ts:55`, `sheet-doc.ts:135`). Public form: `validatePose/Sheet(input)`, `defaultProp(type)`.
- `boneEndingAt`, `jointsOfBone` (rig topology): public as a `rig` query object.
- `buildFigureScene` + mesh name strings `bone:`, `joint:`, `grab:` parsed in `three/pick.ts:11-49` and `viewer.ts:153-155`: a stringly-typed contract between packages. Public form: `packages/three` exports `pickTarget(mesh)`.
- `anatomy/rom` is not exported by `src/index.ts` at all. It is legitimate public data and needs an export.
- `src/index.ts` exports `model/load`, `library`, `render/raster` (resvg), `viewer`: all Node-only, so a browser cannot import the root. Public API needs browser-safe entry points.

**Engine logic re-implemented in the app:**
- Joint value normalisation and antonym handling `state/joints.ts:19-49` (duplicates the vocabulary in `src/model/schema.ts:18-60`).
- Left/right counterpart and mirroring of an edit `joints.ts:52-56`, `actions.ts:44-45,99-108`.
- World direction from a solved bone (vector to azimuth/elevation) `joints.ts:66-89`, and the same atan2/asin maths again in `three/pick.ts:140-159`.
- Canonical YAML serialisation and key order `state/serialize.ts:4-49`; engine has parse but no serialise. The key lists are a second copy of the schema.
- Pose/sheet validation message formatting `serialize.ts:57`, `sheet-doc.ts:136` (engine has `describeIssue`, `src/model/parse.ts:19`).
- Pose id resolution, four variants with different behaviour: `pose-detail.tsx:20-30`, `sheet-doc.ts:110-118` (bundled first), `src/model/sheet.ts:49-60` (inline first), `sheet-builder-page.tsx:87-92`.
- Blank documents `doc.ts:14-23`, `sheet-doc.ts:11-16`.
- 3D lights, camera, colours `viewer.ts:42-92` next to `src/viewer/html.ts` and `viewer-src/main.ts` (164 + 220 lines), a second viewer (my inference: overlapping; compare in the three audit).
- Family list `meta-panel.tsx:5`, discipline list `library-page.tsx:10` and `meta-panel.tsx:37-41`, breath list `meta-panel.tsx:94` and `step-row.tsx:7` (lacks `hold`), side list `step-row.tsx:6`, paper/orientation defaults `sheet-options.tsx:15,27,38,50,61` (second copy of schema defaults).

**App logic that belongs in the engine:** joint operations and reducer (`actions.ts`, `joints.ts`), `toYaml`, `serializeSheet`, sheet operations (add/move/remove step and section, `sheetFromSequence`, self-contain/bundle), resolver, blank pose/sheet, default prop, slugify (`meta-panel.tsx:7-8`), "world direction of bone". Undo history (`history.ts`) is app logic and stays.

## 3. State and persistence

Signals and stores:
- `state/doc.ts`: `pose` (authored input), `selectedBone`, `selectedJoint`, `linkSides`, `view` 2d/3d, `styleId`, `showJoints`, `history`, plus module variable `lastWasTransient`. Only `pose` is saved. `styleId` and `showJoints` are lost on reload and are not part of the pose.
- `state/sheet-doc.ts`: `sheet`, computed `stepCount`. NOT saved.
- `state/collection.ts`: `myPoses`, `mySheets` (saved on every change).
- `state/preview.ts`: computed `parsed`, `previewSvg`, `issues`.
- `state/layout.ts`: `snap`, `sheetHeight`, `viewportHeight`, `adjusting`, computed `stageBottom`.
- `state/library.ts`: module caches `cache`, `thumbs`. `router.ts`: `route`.

localStorage keys (no version field, no migration):
- `asanakit.draft`: pose as YAML, written 400 ms debounced (`persist.ts:8-9,31-35`); unreadable draft is deleted with only a console warning (`:20-23`), no copy kept.
- `asanakit.my-poses`: JSON `[{id,name,yaml,savedAt}]`, newest first.
- `asanakit.my-sheets`: JSON `[{id,name,spec,savedAt}]`, `spec` is a parsed input object, not YAML.
- sessionStorage `asanakit.recovered` (set by `recover.ts:14` and `index.html:34`).

Limits and failure modes: `kv.set` has no try/catch (`kv.ts:19`), a quota error propagates (browser quota not checked). `readList` does `JSON.parse(raw) as T[]` with no validation (`collection.ts:23-27`), executed at import (`state/app.ts:6`): corrupt data kills the boot; the recovery script then clears caches, not localStorage (`index.html:48-53`), so it stays white. No `navigator.storage.persist()` (grep: 0 hits). WebKit deletes script-writable storage, localStorage included, after seven days of Safari use without interaction with the site; home-screen web apps are exempt: https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/

Undo/redo (`history.ts`): pose only, whole-document snapshots, cap 100, transient gestures coalesce, in memory; reset on every load. Sheets have none.

Recovery (`recover.ts` + a second hand-written copy in `index.html:20-66`): on script/link load failure or chunk import error, unregister all service workers, delete all caches, reload once.

`entitlements.ts`: `can()` returns `true` for everything (`:7`). No plan or license logic. Call sites: `export-menu.tsx:80,87`, `sheet-builder-page.tsx:117`. `unlimited-poses` and `view-3d` are never checked. Dead abstraction: delete.

Import/export/share:
- Pose YAML out: `toYaml` canonical order. In: file (`.yaml,.yml,.json`) or paste; validated, then loaded into the draft only, not added to My poses.
- Sheet YAML out: `stringify(selfContained())`, file `<id>.sheet.yaml`, with referenced OWN poses inlined as fully defaulted specs. In: file only. `sequence` files cannot be imported.
- SVG 900x1100; PNG via canvas at 3x (2700x3300); sheet PNG `widthMm*4*3` px per page (`sheet-builder-page.tsx:164`, `download.ts:14`); GLB; print through a hidden iframe (`download.ts:47-63`; behaviour on iOS Safari not checked).
- Share link: the CONTENT, not an id. YAML, deflate-raw, base64url in the URL fragment (`lib/share.ts`), budget 7500 characters, `location.origin` as base. Probe: one pose 916 chars; Ashtanga primary (50 steps) 763; sheet with 10 own poses 5,155, with 15 7,211, with 20 9,109 (over budget). No format or envelope version outside the YAML's `asanakit: 2`.

## 4. What a yoga teacher can and cannot do

- **Load one asana:** yes (library, detail, "Edit a copy"). Gap: it replaces the current draft silently.
- **Change it:** yes, very deeply, by joints. Gaps: joint-level anatomy vocabulary only, no annotations/alignment lines, no teacher note, no "variation of" record.
- **Save as their own:** yes, on this device in this browser. Gaps: rename changes the id (`meta-panel.tsx:25`), so Save creates a second entry; two "My Asana" poses or two forks of the same asana overwrite each other; no duplicate, no confirm on delete, no backup.
- **Open a full sheet:** only a bundled sequence, a saved sheet, a file or a link. Loading replaces the unsaved sheet silently.
- **Change it:** add/remove/reorder within a section, side/breath/count. Gaps: no move between sections, no section reorder, no duplicate step, no labels/notes/cues, no undo.
- **Swap poses:** no replace action; remove, add at end, press up repeatedly. Editing a pose used in a bundled-sequence sheet creates `<id>-variation` that the sheet does not pick up.
- **Combine parts of two sheets:** impossible. One sheet open, no section import, no copy between sheets. Only manual re-entry.
- **Take a colleague's sheet and adapt it:** open link or file, then: their inline poses show as raw ids with blank thumbnails (`stepName` `sheet-builder-page.tsx:87-92`; `thumbnail` library only, `library.ts:39-46`); they cannot be opened or saved to My poses; if the teacher adds one of their own poses, export/print/share REPLACES `poses` with only the own ones (`sheet-builder-page.tsx:98`) and the colleague's poses are lost ("unknown pose"). "Add pose" of an own pose with the same id as the colleague's one: the inline one wins silently.
- **Print/export:** yes (vector print, PNG per page; SVG/PNG/GLB per pose). Gaps: no direct PDF file, no per-page SVG download (llms.txt:14 claims it), print of a single pose only via export. Preview and print can differ: preview resolves bundled first, print uses inlined own poses first, when an own pose has a bundled id.
- **Offline:** yes after first load (all js/css/html/png/svg precached, `vite.config.ts:32-33`). Risks: recovery path deletes the offline cache; a deploy under an open tab removes old lazy chunks (`skipWaiting` + `cleanupOutdatedCaches`), the reload then loses the sheet. No update or offline indicator.
- **Phone to laptop:** share link (one pose or one sheet, under budget) or file, one item at a time. No export-all, no import of a collection, no sync. Opening a link puts it in the draft, not into the collection.
- Failed share link: console message and silent redirect to the library (`app-shell.tsx:34-37`).

## 5. Surf in the app (file:line)

- `editor/public/llms.txt:3` "surf postures", `:10` "surf positions"
- `app/library/library-page.tsx:10` `DISCIPLINES = ['yoga','surf']`; `:27,40-49,71` discipline filter and chips
- `app/library/pose-detail.tsx:73` discipline tag
- `app/editor/meta-panel.tsx:5` families `riding`, `paddling`, `waiting`; `:35-42` Discipline select with `surf`, `other`
- `app/editor/props-panel.tsx:53-57` surfboard fields; `:58-64` wave fields; `:77` surfboard anchors; `:166` comment "boards and waves"; `:188` "a board and a wave make a surf one"
- `app/state/library.ts:32-33,50,55,58` discipline in families and filter
- `app/state/actions.ts:13`, `app/state/serialize.ts:6`, `app/state/doc.ts:17` `discipline`
- `editor/index.html`, `vite.config.ts` manifest, `tests/editor`: no surf hits (grep -rniE "surf|wave|board|riding|paddl|discipline|waiting").

Trap for E1: family chips appear only when a discipline is selected (`library-page.tsx:27`); removing discipline must make family chips always visible. After removing `wave`, the `boolean` field kind (`props-panel.tsx:11,116-127`) is dead. Related stale text: "121" hardcoded in `index.html:11` and `llms.txt:3,10`; `llms.txt:19` says "20-bone rig" and "schema v2", the rig has 21 bones.

## Findings

Data loss and correctness (by code reading unless "probe"; not reproduced in a browser):
1. Sheet not persisted (`persist.ts`, `sheet-doc.ts:18`). Certain.
2. Sheet id constant `my-sheet`, Save overwrites (`sheet-doc.ts:13,19`, `collection.ts:63`, `sheet-builder-page.tsx:171`). Certain.
3. Pose id collisions and rename-duplicates (`doc.ts:16`, `pose-detail.tsx:49`, `meta-panel.tsx:23-26`, `collection.ts:53-56`). Certain.
4. Draft replaced without confirm by fork, open, import, link, blank (`doc.ts:98`). Certain.
5. `selfContained()` drops existing inline poses (`sheet-builder-page.tsx:95-99`). Certain.
6. Saved sheets store `doc`, not a self-contained copy (`sheet-builder-page.tsx:171`): deleting an own pose breaks the whole preview with "unknown pose". Certain.
7. Preview/print resolution order differs (`sheet-doc.ts:110-118` vs `src/model/sheet.ts:50-55`). Certain.
8. Switch to World: 13 of 734 switches on 121 poses give a schema error (azimuth on a bone at elevation -90, e.g. `halasana thorax`), and 7 twisted bones lose their twist (`joints.ts:66-89`, `actions.ts:47-56`), contradicting the "never jumps" comment (`joints.ts:63-65`). Probe.
9. Selecting `head` then showing 3D: the head mesh is a `Group` named `bone:head` (`src/three/scene.ts`, `headMesh`), `applyHighlight` calls `material.clone()` on it (`viewer.ts:149-163`), expected TypeError. High confidence, not reproduced. The same Group makes the skull not tappable in 3D (`pick.ts:82` non-recursive).
10. GPU memory: each edit rebuilds the figure and never disposes geometries/materials, cloned highlight materials neither (`viewer.ts:220-227,152-163,241-247`). The render loop runs continuously even when idle (`:207-213`). Certain.
11. Tool panel grabber: pointer-up snaps and the following `click` then cycles again (`ui/sheet.tsx:67-92`). My inference, verify in browser.
12. No error boundary and no WebGL-failure handling; `library()` parses at render time, so one bad bundled pose blanks the app (`library.ts:20-30`).
13. App forces `physics: 'none'` (`export-menu.tsx:27`, `preview.ts:25,37`): a `settle` pose renders differently from the CLI.

Maintainability:
14. Two copies of the stale-build recovery (`index.html:20-66`, `recover.ts`), both destructive to offline caches.
15. Inline `style=` strings throughout TSX (including all six TSX font violations) bypass the stylesheet.
16. `history.ts`/`dispatch` rely on a module flag; unchanged values still push undo steps (`doc.ts:72`, handlers always return new objects).
17. Component files render by `innerHTML` in 4 places (`canvas2d.tsx:25`, `pose-card.tsx:17`, `step-row.tsx:21`, `pose-detail.tsx:40`) plus `dangerouslySetInnerHTML` (`sheet-builder-page.tsx:69`): safety rests on engine escaping of user text from shared links (engine audit must confirm; not checked).

## 6. Stack assessment (30 years)

Solid: TypeScript strict; web platform APIs already used well (CompressionStream, ResizeObserver, File, canvas, print CSS); pose data as YAML with a schema; small pure reducer; no CSS framework, no component library, no router library.
Churn risk: Vite major versions; `vite-plugin-pwa` + Workbox (generated SW, the source of the recovery code); `three` 0.x (pinned); zod major versions leaking into the app via raw schemas; Preact/signals (small, low API churn, my inference; keep UI thin so it is replaceable).
Custom where the platform would do:
- `.modal-veil` divs: use `<dialog>` (focus trap, Escape, inert background for free). grep `Escape|aria-modal` = 0 hits.
- Pose picker, sheet menu lists: fine as buttons.
- Generated service worker: a hand-written one of some 40 lines with a versioned precache list could replace plugin + Workbox + both recovery copies (recommendation; weigh in E8).
- localStorage behind `KV`: move to IndexedDB (or OPFS) with an async store, a version number and export-all. The `KV` seam is synchronous and string-only, so it must change.
- `engineTsResolver` (`vite.config.ts:13-23`): my inference, unnecessary once packages are consumed (and likely already, Vite maps `.js` to `.ts`); not checked.
Hash router: good choice for 30 years (any static host, works from cache). Gaps: no not-found state, `decodeURIComponent` can throw (`router.ts:13`), editor and sheet URLs do not name what is open.
Service worker: `autoUpdate`, `skipWaiting`, `clientsClaim`, `cleanupOutdatedCaches`, max file 4 MB (main chunk in existing `dist` 513.5 KB, scene chunk 560.1 KB, uncompressed, stale build). No `_headers`, no CSP.
CSS: two global files, custom properties, one 510-line `components.css` (over the 450 hard max). Uses `dvh`, `color-mix`, `backdrop-filter`.
Accessibility: good: aria-labels on icon buttons, focus-visible rings, 44px targets on main controls, range inputs labelled. Bad: `<label>` not associated with controls (meta, sheet options, props selects partly), `role="tablist"` without `role="tab"` (pose-panel, joint-panel, camera), no focus management in modals, several targets under 44px (stepper 30x21, row actions 36x26, 32px chips), 3D view and drag posing have no keyboard path (joint sliders are the alternative).
Mobile: genuinely mobile-first (safe areas, dvh, `interactive-widget`, breakpoints 360 / 640-899 / 900). Desktop is a stretched phone layout on library and sheet pages.

## 7. Rule violations

`:hover` (3 rules): `app/styles/components.css:375,376,377` (block `:374-378`).
`prefers-reduced-motion`: `app/styles/base.css:87-89` (plus owner rule: add a test that fails if it returns).
Dark theme: none (grep `prefers-color|dark` = 0). Links: no `<a>` elements, nothing to violate.
Text below 16px, `app/styles/components.css` (29 lines): 28, 71, 81, 99, 201, 214, 224, 282, 288, 300, 331, 335, 337, 348, 350, 355, 382, 383, 385, 386, 405, 408, 421, 423, 426, 440, 447, 498, 507. Line 331 (`.slider-value input`, 0.85rem) also defeats the 16px iOS anti-zoom rule of `base.css:73`.
Text below 16px, TSX inline (6): `library/pose-detail.tsx:80`, `sheet/sheet-options.tsx:67`, `sheet/pose-picker.tsx:53`, `sheet/sheet-menu.tsx:99`, `editor/muscles-panel.tsx:36`, `editor/export-menu.tsx:167`.
Also check printed sheet SVG text sizes (engine, not my area).

## 8. Code rule violations

Files over 200 lines: `app/styles/components.css` 510 (over hard max), `app/three/viewer.ts` 249, `app/editor/joint-panel.tsx` 240, `app/editor/props-panel.tsx` 223.
Functions over 30 lines (probe, TypeScript AST, 25 hits): createViewer 188 (`three/viewer.ts:62`), ExportMenu 155 (`editor/export-menu.tsx:17`), SheetBuilderPage 112 (`sheet/sheet-builder-page.tsx:74`), MetaPanel 104 (`editor/meta-panel.tsx:11`), LibraryPage 89 (`library/library-page.tsx:21`), SheetMenu 81 (`sheet/sheet-menu.tsx:23`), PosePanel 79 (`editor/pose-panel.tsx:24`), PoseDetail 77 (`library/pose-detail.tsx:33`), SheetOptions 76 (`sheet/sheet-options.tsx:13`), Canvas3d 69 (`editor/canvas3d.tsx:19`) and its effect 32 (`:26`), EditorPage 68 (`editor/editor-page.tsx:124`), Sheet 68 (`ui/sheet.tsx:30`), SliderRow 62 (`ui/slider-row.tsx:31`), JointPanel 59 (`editor/joint-panel.tsx:182`), PropsPanel 57 (`editor/props-panel.tsx:167`), MusclesPanel 53 (`editor/muscles-panel.tsx:7`), FieldControl 47 (`props-panel.tsx:118`), PosePicker 47 (`sheet/pose-picker.tsx:13`), ChannelSliders 46 (`joint-panel.tsx:130`), StepRow 40 (`sheet/step-row.tsx:17`), LintChips 37 (`editor/lint-chips.tsx:6`), Canvas2d 33 (`editor/canvas2d.tsx:16`), createCollection 33 (`state/collection.ts:38`), AppShell 32 (`ui/app-shell.tsx:40`).
More than 4 parameters: none.
Boolean parameters: `state/history.ts:16` (two), `state/actions.ts:84,102,149`, `editor/props-panel.tsx:95,170`, `ui/slider-row.tsx:15` (callback `transient`).
Magic numbers (main): render sizes 900x1100 (`export-menu.tsx:28,95`), 600x720 (`preview.ts:26`), 180x220 (`library.ts:44`, `library-page.tsx:14`), 420x480 (`pose-detail.tsx:40`), mm*4 (`sheet-builder-page.tsx:164`), picker cap 40 (`pose-picker.tsx:23`), count max 10 (`step-row.tsx:47`), columns list (`sheet-options.tsx:48`), camera/light values (`viewer.ts:87-107`), `60_000` (`download.ts:61`), angle limits repeated (`joint-panel.tsx:21-25`, `pose-panel.tsx:15-19`).
Non-null/cast debt: `as` casts on every DOM event value and in `actions.ts:36-39,152`.
TODO/FIXME: none (grep). Commented-out code: none found (regex on comment lines). Default exports: only `editor/vite.config.ts:25` (required by Vite).

## 9. Tests

`tests/editor/state.test.ts` (123 lines, 11 cases): joint read/write/counterpart, reducer (set-joint, linked mirroring, world mode, reset/mirror/muscle/contact), history coalescing, YAML round-trip of every bundled pose, collection over `memoryKV`, entitlements.
`tests/editor/pick.test.ts` (31 lines, 3 cases): mesh-name parsing only.
Not covered: `pickHandle`, `aimFromPointer` (written to be testable), `aim-bone`, `set-meta`, `set-root`, `set-camera`, `set-props`, dispatch/undo wiring, persist, all of sheet-doc, share round-trip and budget, upload/download, router, recover, library filter, preview, every component. No browser test at all. Coverage includes only `src/**` (`vitest.config.ts`), so the app's coverage is unmeasured.
Mocks: none (grep `vi.|mock|stub|spy|fake` = 0). `memoryKV` is a second real implementation shipped in app code only for tests.
`tests/editor/virtual-poses-node.ts`: aliased in `vitest.config.ts` but no test imports any module that loads the virtual module (grep `state/library|sheet-doc|preview|persist` in tests = 0): dead.

## 10. Build and deploy

`package.json` scripts: `editor:build` = `vite build --config editor/vite.config.ts` to `dist/editor` (`emptyOutDir`); `deploy` = `npm run editor:build && wrangler pages deploy dist/editor --project-name asanakit --commit-dirty=true`. Domain `https://asanakit.franzai.com/` (`index.html:9`; DNS/live state not checked). No wrangler config file, no `_headers`.
Problems: `--commit-dirty=true` hides an uncommitted tree; no `verify`, no push check, no `--branch`; `poses` are baked from the working tree. `verify` builds the app but `deploy` does not call it.
Fingerprinting: Vite hashes `assets/*`; `dist/editor/registerSW.js` is loaded unhashed (existing `dist/editor/index.html:19`), against the owner rule. Fix: `injectRegister: 'inline'` or register from `main.tsx`.

For `apps/studio` consuming built packages:
- Delete `resolve.alias['@asanakit']` (`vite.config.ts:60`), `engineTsResolver`, `paths` and `"../src"` in `editor/tsconfig.json`, `rootDir: ".."`, vitest aliases.
- `vite-plugin-poses.ts:6` hardcodes `../poses`: `packages/library` should build and export a browser-safe data module; delete the plugin, the `.d.ts` and the node stand-in.
- Packages need subpath exports free of `node:*`, resvg and Rapier for the browser.
- `apps/studio/package.json` gets `preact`, `@preact/signals`, vite, preset, pwa plugin, wrangler; engine drops preact/signals. `yaml` use disappears from the app once the engine serialises.
- Build order: packages before app (workspace script or TS project references).
- Out dir `apps/studio/dist`; deploy script moves into the app; keep project name `asanakit` and the origin, or all users lose localStorage and the installed PWA.
- Keep the storage keys and `#/p/`, `#/s/` link formats readable forever: links already shared carry v2 YAML, so the v2 to v3 migration must run in the app's import path.

## 11. Verdict per module

Keep: `state/history.ts`, `lib/share.ts` (add an envelope/version), `lib/upload.ts`, `lib/download.ts` (verify print on iOS), `router.ts` (add not-found and object ids), `editor/hit-targets.ts`, `ui/icons.tsx`, `library/pose-card.tsx`, `ui/slider-row.tsx`.
Refactor: `state/actions.ts` + `joints.ts` + `serialize.ts` (move to engine, then a thin adapter), `state/preview.ts`, `state/layout.ts`, `three/pick.ts` (into `packages/three`), `three/glb.ts` (one call to a public export), `library/library-page.tsx`, `pose-detail.tsx`, `canvas2d.tsx`, `canvas3d.tsx`, `lint-chips.tsx`, `ui/sheet.tsx`, `ui/app-shell.tsx`, `styles/base.css`, `recover.ts` + the inline script (one copy, or gone with a new SW).
Rewrite: `state/collection.ts`, `persist.ts`, `kv.ts`, `doc.ts`, `sheet-doc.ts`, `app.ts` (new object model: stable ids, document store, autosave of every document, undo for sheets, provenance); all of `sheet/*.tsx` (remix needs a different information architecture); `export-menu.tsx`, `meta-panel.tsx`, `joint-panel.tsx`, `props-panel.tsx`, `pose-panel.tsx`, `muscles-panel.tsx` (oversized components, teacher-facing concept decides); `three/viewer.ts` (split, dispose, render on demand, head fix); `styles/components.css`.
Delete: `state/entitlements.ts`, `tests/editor/virtual-poses-node.ts` (unless a test starts using it), `engineTsResolver`.

## Ticket proposals

Recommendation: A1-A6 fix live data loss and should run before E9 (they are small and their logic moves into the rebuild).

A1 (E0, M) Autosave the working sheet. Why: finding 1. Files: `editor/app/state/persist.ts`, `editor/app/state/sheet-doc.ts`, `tests/editor/persist.test.ts`. Steps: key `asanakit.sheet-draft`, same validate-then-load as the pose draft. Proof: new test with `memoryKV`: edit, restart persistence, sheet equal. Deps: none.
A2 (E0, S) Unique ids for new documents so Save never overwrites another one. Files: `state/collection.ts`, `state/sheet-doc.ts`, `state/doc.ts`, `library/pose-detail.tsx`, `editor/meta-panel.tsx` (rename keeps id), test. Steps: `uniqueId(base, taken)`. Proof: two new sheets saved give two entries; rename then save gives one. Deps: none.
A3 (E0, S) Self-contained sheets keep all inline poses, and Save/preview/print use the same self-contained document and resolution order. Files: new `state/bundle.ts`, `sheet/sheet-builder-page.tsx`, `state/sheet-doc.ts`, test. Proof: sheet with a foreign inline pose plus an own pose round-trips with both. Deps: none (conflicts with A2 on sheet-doc: run after).
A4 (E0, S) Confirm before replacing unsaved work and before deleting. Files: `state/doc.ts` (dirty flag), `pose-detail.tsx`, `export-menu.tsx`, `sheet-menu.tsx`, `ui/app-shell.tsx`. Proof: test of the dirty flag; manual browser check. Deps: A1, A2.
A5 (E0, S) Survive corrupt storage and offer a full backup file. Files: `state/collection.ts`, `sheet/sheet-menu.tsx`, new `lib/backup.ts`, test. Steps: validate entries, quarantine bad raw value under a second key, export/import all (merge by id, keep both on conflict), call `navigator.storage.persist()`. Proof: test with garbage value boots and keeps the raw copy; backup round-trip. Deps: A2.
A6 (E0, S) Fix switch-to-World (pole azimuth 0, keep twist) and head selection in 3D. Files: `state/joints.ts`, `state/actions.ts`, `three/viewer.ts`, `tests/editor/state.test.ts`. Proof: test over all 121 poses x all bones yields 0 schema errors (today 13/734); highlight test on a `buildFigureScene` group with `head` selected. Deps: none.
A7 (E1, S) Remove surf from the app. Files: the list in section 5. Steps: family chips always visible; drop discipline UI and `boolean` field kind. Proof: `grep -rniE "surf|wave|riding|paddl|discipline" editor` = 0; typecheck. Deps: E1 format ticket removing `discipline` (same commit, else typecheck fails).
A8 (E2, S) Delete `entitlements.ts`. Files: that file, `export-menu.tsx`, `sheet-builder-page.tsx`, `state.test.ts`. Proof: grep `can(` = 0, gates green. Deps: none.
A9 (E2, M) Engine gets joint and pose editing operations (read/write joint, mirror, world direction, reducer, default prop, blank pose). Files: `packages/engine/src/edit/*` (from `editor/app/state/{actions,joints}.ts`), app adapters, moved tests. Proof: moved tests green; boundary test. Deps: E2 workspaces, A6.
A10 (E2, M) Engine gets `serializePose`, `serializeSheet`, `parsePoseInput`; app drops `yaml`. Files: engine `model/serialize.ts`, `state/serialize.ts`, the 7 `yaml` importers. Proof: round-trip test on all poses and sequences; `grep "from 'yaml'" apps/studio` = 0. Deps: E2.
A11 (E2/E7, M) Engine gets sheet operations and one resolver (add, move across sections, replace, remove, extract section, merge, bundle). Files: engine `sheet/ops.ts`, `state/sheet-doc.ts`, tests. Proof: unit tests per operation, inputs not mutated. Deps: E2, A3.
A12 (E2, M) Browser-safe public entry points (`rom`, rig topology, styles, camera, `solvePose`, scene + `pickTarget`); app imports only package names. Files: package `exports`, all 27 importing app files. Proof: dependency-cruiser rule "studio must not import `packages/*/src`"; app build. Deps: A9, A10, A11.
A13 (E2, M) Move app to `apps/studio` with own package.json, tsconfig, deploy; library package replaces the virtual module. Files: `editor/**`, `vite-plugin-poses.ts` (deleted), root configs. Proof: `npm run build -w apps/studio`; same `dist` file list. Deps: A12.
A14 (E2, S) Safe deploy. Files: `package.json`, new `scripts/deploy-studio.mjs`, `vite.config.ts` (`injectRegister: 'inline'`). Steps: refuse dirty or unpushed tree, run verify, drop `--commit-dirty`. Proof: script exits non-zero on a dirty tree; no unhashed `.js` referenced in built `index.html`. Deps: none.
A15 (E9, S) CSS rules: remove `:hover` and reduced-motion, all text at least 16px, no inline font sizes. Files: `styles/*.css`, the 6 TSX files. Proof: new test greps CSS/TSX and fails on `:hover`, `prefers-reduced-motion`, font sizes below 16px; browser check at 360px. Deps: best as part of the E9 design; can run now.
A16 (E9, M) Versioned document store on IndexedDB with migration from the three localStorage keys (old keys kept). Files: `apps/studio/src/store/*`, test with a real IndexedDB in a headless browser (no mocks). Proof: migration test from fixture strings. Deps: E3, E8.
A17 (E9, S) Import of every shared or uploaded document goes through the engine migration chain and lands in the collection with a conflict choice; readable error on failure. Files: `ui/app-shell.tsx`, `lib/share.ts`, import module. Proof: golden v2 link strings still open. Deps: E3, A16.
A18 (E9, M) 3D viewer: dispose resources, render on demand, `<canvas>` failure message. Files: `three/viewer.ts` split into 2-3 files. Proof: after 100 `setFigure` calls `renderer.info.memory.geometries` stays constant (headless browser). Deps: A12.
A19 (E9, M) Browser smoke tests of the teacher jobs (load, edit, save, reload; sheet open, swap, print HTML; offline). Files: `apps/studio/e2e/*`. Proof: the suite. Deps: E9 screens.

## Contradictions and additions to PLAN.md

- "Saved work lives only in localStorage" is optimistic: the working sheet is not saved at all.
- "apps/studio uses only public exports" needs browser-safe entry points; today's root export is Node-bound (E2 scope is bigger than moving folders).
- Existing data and links (v2 in localStorage and in shared URLs) are already in the wild (my inference: the app is deployed; live state not checked), so "no backward compatibility before v3" must not apply to the Studio's readers.
- E7 "merge and split of sheets as pure functions" is a prerequisite of E8/E9 remix and partly belongs in E2.

## Open questions the code cannot answer

1. Are there real users with saved data today? Recommendation: assume yes, migrate, never delete old keys.
2. Should GLB export and the surf-era "other" concept stay in a teacher app? Recommendation: drop GLB from the Studio menu (CLI keeps it); decide in E8.
3. Fix data loss now or wait for the rebuild? Recommendation: now (A1-A6).
4. Is a paywall planned? Recommendation: delete the seam; add real logic only when there is a product decision.
