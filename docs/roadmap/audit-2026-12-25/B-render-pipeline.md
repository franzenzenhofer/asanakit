# B - Render and output pipeline audit

Scope read completely: `src/render` (14 files), `src/props`, `src/three`, `src/export3d`, `src/viewer`, `src/physics`, `src/cli`, `viewer-src`, `scripts`, tests in `tests/{render,props,export3d,viewer,physics,integration}`, plus `editor/app/three`, `src/model/{schema,sheet,steps}.ts`, `src/solve.ts`, `src/core/{head,camera,types}.ts`. Tests, typecheck, lint and build were NOT run. Behaviour claims marked "probe" come from small scripts run with `npx tsx` against the source (`/private/tmp/claude-501/s/059901273825/scratchpad/b-probe*.mjs`, `b-funcs.cjs`). Probes wrote nothing to the repo.

## Summary

1. Practice sheet pagination is broken: with 1 column (portrait or landscape) or 2 columns landscape, page 1 comes out blank and cells can run off the page (probe: 371 mm cell on a 192 mm limit).
2. `show.cues` and step `note` are accepted by the sheet schema and never printed (probe: both false). A teacher cannot put notes on a sheet today.
3. Muscle shading uses a camera-azimuth trick (`cos/sin(azimuth)`, `src/anatomy/muscles.ts:131-153`): muscles land on the wrong side when the figure is turned 180 and collapse to the bone when turned 90 (probe). This is exactly the view hack the doctrine forbids.
4. There are NO golden renders (`grep toMatchSnapshot|golden tests` = 0 assertions). "Byte-deterministic" is only tested as "same process renders twice".
5. PNG is NOT machine-independent: `loadSystemFonts: true` (`src/render/raster.ts:25`), despite the docstring claim.
6. Styles are clean token sets: 0 `style === id` / `style.id ===` branches. But 3D ignores styles entirely and has its own colours, radii and head proportions.
7. 2D and 3D share only the skeleton, `matModel`, `surfboardModel`/`BOARD_PLAN` and `headFrame`. Block, strap, wall, ground, wave exist only in 2D (inline geometry in `src/render/props.ts`).
8. The interactive 3D viewer is implemented twice (`viewer-src/main.ts` and `editor/app/three/viewer.ts`).
9. 0 of 121 bundled poses use `annotations`, 0 use `physics: settle`, the editor has no annotation UI. Annotations have no text bounds (long labels clip, probe).
10. Layer boundaries are violated today: `model/sheet.ts:2` imports `render/styles`, `render/index.ts` re-exports the resvg/svgo rasteriser, `solve.ts` imports physics, viewer reads its bundle from a relative disk path, `src/cli` holds real logic.

## Inventory

Line counts (`wc -l`):
- `src/render` 14 files: annotations 223, styles 251, props 236, scene 226, hand 177, head 163, sheet-page 152, sheet-layout 142, figure 139, sheet 111, camera 106, anatomy 90, svg 69, project 53, raster 52, printable 28, paper 21, context 18, index 11.
- `src/props/geometry.ts` 141. `src/three`: scene 228, props 124. `src/export3d`: gltf 43, shims 29. `src/viewer/html.ts` 220. `src/physics`: settle 136, rapier-types 67, world 23.
- `src/cli`: index 41, resolve 86, commands/{render 251, info 121, view 105, export 81}.
- `viewer-src/main.ts` 164. `scripts`: gallery 123, build-viewer 32.
- 290 functions in 41 source files (TypeScript AST count).

### Q1. Pipeline, skeleton to each output

1. YAML to `PoseSpec`: `model/index.ts parsePose` (zod, `model/schema.ts poseSchema`).
2. `PoseSpec.figure` to world skeleton: `resolveFigure` + `core/skeleton.ts solveSkeleton`; async path `solve.ts solvePose` adds `physics/settle.ts settleSkeleton`.
3. Camera: `core/camera.ts resolveCamera`; `render/camera.ts viewQuat` + `viewSkeleton` (orthographic; depth = view z at bone midpoint).
4. Framing: `render/scene.ts contentBounds` (bones + head pad + `props.ts propsBounds` + `annotations.ts annotationsBounds` + `style.padding`), then `project.ts fitProjection` (only y flip), shifted by the title band.
5. Layers in `scene.ts renderSvgNode`: defs marker, background, title, `renderProps`, `anatomy.ts renderMuscles`, `figure.ts renderFigure` (bones via `hand.ts drawnLine`, `torsoShape`, `head.ts renderHead`, `joints`), `renderAnnotations`, caption.
6. SVG string: `svg.ts serialize` (`num()` = 3 decimals).
7. PNG: `raster.ts renderPng` (resvg). Optional `optimizeSvg` (svgo).
8. Contact sheet: `sheet.ts renderSheetNode` (nested `<svg>` per cell).
9. Paper sheet: `model/sheet.ts expandSheet` (+ `model/steps.ts expandStep`) -> `sheet-layout.ts layoutSheet` -> `sheet-page.ts renderSheetPages` -> `printable.ts buildPrintableHtml` -> browser print = PDF.
10. GLB/glTF: `export3d/gltf.ts exportScene` -> `three/scene.ts buildFigureScene` + `three/props.ts buildPropMeshes` -> GLTFExporter (`export3d/shims.ts` FileReader shim).
11. Viewer HTML: `viewer/html.ts buildViewerHtml` / `buildShowcaseHtml` (JSON payload with skeletons + bundle from `dist/viewer/viewer.bundle.js`, built by `scripts/build-viewer.ts` from `viewer-src/main.ts`).

Shared 2D/3D: skeleton, `headFrame`, `matModel`, `surfboardModel`, `BOARD_PLAN`. Duplicated or divergent:
- Board centre rule: `render/props.ts:125-127, 207-209` versus `props/geometry.ts:113-133` (two different formulas; 2D does not call `surfboardModel`).
- Limb thickness: style `figure.strokeWidth` (0.022 stick) versus `three/scene.ts:38` `BONE_RADIUS 0.016`; same constants copied again in `physics/settle.ts:21-22`.
- Head: style `rx 0.046 / ry 0.062` versus `HEAD_RADIUS 0.055` scaled `0.82, 1.18, 0.9` (`three/scene.ts:136`). 3D has a nose (`three/scene.ts:151-153`), 2D explicitly has none (`head.ts:4-6`).
- Colours: `three/scene.ts` DEFAULT `#1a1a1a`, engaged `#c0392b`, stretched `#2471a3`, occiput `#c8c8c8` versus styles `#111111`, `#d1495b`, `#2a7fb8`. `FigureSceneOptions` takes no `Style`.
- Joints: 2D draws 14 landmarks only with `--joints` (`figure.ts:10-25`); 3D always draws every landmark except head.
- Muscles: 2D draws bellies (azimuth hack); 3D repaints whole bones (`three/scene.ts muscleBones`, which hardcodes the torso list again).

## Findings

### Q2. Figure drawing

1. Torso: closed Catmull-Rom through 6 landmarks, `shoulderL, chest, shoulderR, hipJointR, hipCenter, hipJointL` (`figure.ts:74-90`), only if `torsoWidth > 0` (ink, poster, silhouette). In profile the polygon collapses toward a sliver (my inference). No body volume model. Sure.
2. Limbs: each of the 21 bones is one constant-width pen mark (`figure.ts boneLine`); no tapering between upper and lower limb, no thickness token per segment. Hands and feet are just the `hand*`/`foot*` bones drawn as lines; there is no hand or foot shape, no palm, no fingers, no sole, although `hand.ts` sounds like it (it is the pen emulation, not the body hand). Sure. This is the largest quality gap for E5.
3. Head: ellipse rotated by `90 - bone.worldAngle`, occiput "moon phase" shade (`head.ts`). The ellipse does not foreshorten: when the head axis points at the camera (top view) `worldAngle` is arbitrary and rx/ry stay full (`head.ts:107-112`). Sure from code.
4. Joints: dots, style or `--joints` flag; always painted on top, ignoring depth (`figure.ts:138`). Sure.
5. From style tokens: stroke widths, colours, head rx/ry, joint radius, torso width, farOpacity, hand. Hard-coded: `FAR_DEPTH 0.02` (`figure.ts:30`, not multiplied by `skeleton.scale`), `WANDER 0.018`, `SAMPLES 8`, `NIB 0.62`, `PEN` (`hand.ts:45-67`), `RING 40`, `ARC_STEPS 32`, `HEAD_CENTRE_ALONG`, muscle `BULGE 0.35`.
6. Dead tokens (grep: only defined in `styles.ts`): `props.accent`, `muscles.outline`, `muscles.outlineWidth`. Sure.
7. View-specific hacks: `muscleInstances(muscle, azimuth)` (`anatomy/muscles.ts:131-153`, called `render/anatomy.ts:71`). Probe (side camera): standing = anterior correct, pitch 180 = correct, yaw 180 = quadriceps and abs on the WRONG side; yaw 90 with front camera = offsets 0 (should be in profile). Elevation and roll are ignored too. Only 1 bundled pose has root yaw (`top-turn`, surf), but any custom camera plus turned figure, and any twisted torso, is affected (my inference for twists). Fix: give each muscle a 3D offset in the bone's local frame and project it. Sure.
8. Camera presets are cheated 6 degrees (`core/camera.ts:19-31`). This is a documented viewpoint choice, not a renderer hack.

### Q3. Depth and overlap

9. Painter's algorithm in `figure.ts:110-139`: one depth per bone (midpoint), torso = mean of 8 bones, head = head bone, tiebreak `localeCompare`. Weak spots: (a) crossing or bound limbs are sorted per whole bone, no segment splitting; (b) no occlusion halo/gap, so same-colour lines merge where they cross; (c) torso is all-or-nothing, a bone through the torso is wholly in front or behind; (d) `farOpacity` compares to torso depth with a fixed threshold, so a limb can flip opacity with a 1 degree camera change (my inference); (e) joints always on top; (f) the whole muscle layer is under all bones and not depth sorted, far-side muscles are not hidden; (g) all props are under the figure (`scene.ts layers`), so a wall, chair or block in front of the body draws behind it; (h) annotations always on top.
10. Tested: `camera.test.ts` "far arm is painted before the near arm in profile" and depth sign tests. Not tested: torso/head ordering, any oblique camera, crossing limbs.

### Q4. Styles

11. `grep -rnE "style\.id\b|style ===|styleId ===|data-style"` over `src` and `editor/app`: the only hit is the attribute `render/scene.ts:208`. All 7 styles are token sets over `stick` (`styles.ts:92-240`). Token-driven branches (fine): `style.hand > 0` (`figure.ts:62-66`, `head.ts:119-134`, `hand.ts`, `props.ts strokeOr`), `figure.joints`, `torsoWidth <= 0`, `head.shape`, `muscles.show`. Silhouette needs nothing special. Sure.
12. But `StyleOverride` is one level deep and not validated (`styles.ts:240-251`), and the style list is repeated as help text in `cli/commands/render.ts` (`'stick | anatomy | ...'`). `STYLE_IDS` lives in render but is used by the format (`model/sheet.ts:2,32`).

### Q5. Props

13. Schema: `model/schema.ts:188-226` defines 7 types: ground, mat, block, strap, wall, surfboard, wave. Bundled use: mat 108, surfboard 13, wave 13, wall 1, ground/block/strap 0 (grep `type:` over `poses/`).
14. Geometry: mat shared (`props/geometry.ts:48-82`, `three/props.ts:41-85`); surfboard shared but 2D recomputes (`render/props.ts:71-90, 207-222`); block/strap/wall/ground/wave 2D only (`render/props.ts:139-233`), invisible in GLB and viewer (`three/props.ts:119-124`).
15. 2D-only props are flat picture-plane objects, not world objects: `wall.x` is a screen x for every camera and `wall.facing` is never read; `ground` stays a horizontal line in top view; `block` is a flat rectangle at an anchor; `block` bounds use ±width/±height (double) and ignore rotation (`props.ts:111-117`); strap bounds ignore sag. This breaks "2D is a projection of 3D". Sure.
16. Surf deletion list:
    - `src/render/props.ts`: line 6 (`BOARD_WIDTH_RATIO` import), 24-31 `centroid` (only surfboard uses it), 33 `WAVE_STEPS`, 59-69 `wavePoints`, 71-90 `boardOutline`, 125-130 (two cases in `propPoints`), 207-232 (two cases in `renderProp`), comment 19 ("wave"). Also `fromPolar`, `scaleVec` import check (scaleVec still used by strap).
    - `src/props/geometry.ts`: 14, 84-141 (BOARD_WIDTH_RATIO, BOARD_PLAN, SurfboardModel, surfboardModel), header text 3-6, `LandmarkId` import.
    - `src/three/props.ts`: 27 `BOARD_COLOR`, 29-30 `X`,`Y`, 87-116 `surfboardMesh`, 122, imports line 9 `ExtrudeGeometry`, 14 `Quaternion`, 18 `Vector3`, 22 `BOARD_PLAN, surfboardModel, SurfboardProp`.
    - `src/three/scene.ts:34` comment. `src/model/schema.ts:207-225` and `:237` (`discipline`).
    - `src/cli/index.ts:19` description; `src/cli/commands/info.ts:19-26, 34` (`--discipline`).
    - `scripts/gallery.ts:97-106`; `examples/surf.svg`, `examples/surf.png`.
    - `tests/integration/all-formats.test.ts:25-34, 38, 43, 51-57, 99-167, 182-189` (the whole surf half; rewrite against yoga poses so GLB/viewer/keypoints coverage is not lost).
    - `tests/props/geometry.test.ts:13-45 board helper, 101-121`; `tests/render/svg.test.ts:69-77`.
    - Outside my area, seen by grep: `poses/surf/` (13 files), `editor/app/editor/{props-panel.tsx:53-77,166-188, meta-panel.tsx:5,37-39}`, `editor/app/library/library-page.tsx:10`, `editor/public/llms.txt`, `package.json:4,7`, `README.md:3,22,79,99-101`, `docs/AUTHORING.md:246`, `CLAUDE.md:5`, `AGENTS.md:5`, `tests/anatomy/rom.test.ts:73`, `tests/library/integrity.test.ts:17`, `tests/model/pose.test.ts:73-74`.
17. Missing yoga props: bolster, chair, blanket (no type at all). block, strap, wall exist only as 2D sketches. mat is the only complete one.
18. Cost of one new prop today, 3 code files minimum plus 3: `model/schema.ts` (union), `render/props.ts` (two switches: bounds and draw, geometry written twice), `props/geometry.ts`, `three/props.ts`, `editor/app/editor/props-panel.tsx` (fields + defaults), tests, `docs/AUTHORING.md`. There is no registry; nothing fails if `three/props.ts` is forgotten (it returns `[]`). Target: one module per prop returning world-space primitives (polygons, boxes, polylines) that both a generic SVG projector and a generic mesh builder consume.

### Q6. Annotations

19. Six types (`schema.ts:148-186`, `annotations.ts`): angle (arc + degrees), line (extend, dashed, label at midpoint), plumb (vertical across the content), arrow (quadratic bow), label (leader + dot + text), point (dot + label). Placement is picture-plane with fixed offsets (`annotations.ts:85,106,117,151,178`), not scaled by `skeleton.scale` except angle radius.
20. Limits: (a) no collision avoidance; (b) `annotationPoints` (`annotations.ts:182-196`) ignores text extent, angle radius, arrow control point and line `extend`, so output clips (probe: label starts at x 354 of 600 with font 26.8 and a 70 character text); (c) the angle number is the PROJECTED 2D angle (`annotations.ts:68`, `interiorAngle` of picture points), so it changes with the camera and is not the joint angle - wrong teaching data; (d) `label` is in both `annotationBase` and required `text` for type label; (e) no breath, drishti, muscle-callout or left/right annotation; `drishti` and `pose.breath` are never drawn.
21. Data: `grep -rl "annotations:" poses` = 0 of 121. Editor keeps the key but has no UI (`grep annotations editor/app` = only `serialize.ts`).
22. `arrowMarker` is emitted in every SVG with the fixed id `asanakit-arrow` (`scene.ts:213`, `annotations.ts:12`), also when unused. Inline SVGs in one HTML page or one sheet repeat the id; the first definition wins, so arrow colours can bleed between styles. Probe: 2 defs on a 2-cell sheet.

### Q7. Sheets

23. Can express today: name, description, header, footer, A4/Letter, portrait/landscape, 1-8 columns, one style, sections (name + steps), step label, breath glyph, `count` (printed `x5`), side left/right/both (mirrored), numbering, page numbers, inline poses. Contact sheet (`sheet.ts`): grid, title, numbers, one style, any size; no pagination.
24. Page math (`sheet-layout.ts:65-142`): mm units, margin 10, gutter 4, header 16, footer 8, section band 8, cell ratio 1.32; row-major fill, section forces new row and keeps with first row. PDF only through the browser print dialog from `printable.ts`; no PDF writer in the engine.
25. BUG blank first page and overflow (probe, `sheet-layout.ts:95-97,109-126`): portrait 1 col = page 1 empty; landscape 2 col = page 1 empty, page 2 only a section band; landscape 1 col = cells of 371 mm on a 210 mm page. `ensureRoom` breaks even on an empty page and nothing clamps cell height to the page. Only the 4-column default is tested (`sheet-pages.test.ts`).
26. BUG `show.cues` ignored (`sheet-page.ts:48` sets `cues: []`) and `step.note` never read after `steps.ts:34`. `show.breath=false` also hides count and side (`sheet-page.ts:62`). `captionBand` is reserved when only `sanskrit` is true although the caption is breath-only (`sheet-layout.ts:69`).
27. BUG CLI `sheet --spec`: `solvePose(..., { settle: options.settle === true })` (`cli/commands/render.ts:118`) overrides `physics: settle` to false silently. It also ignores `--style --camera --width --height --columns --title --muscles --background --sheet-title --numbered` without warning (`render.ts:194-196`). The web app calls `renderSheetPages(layout)` without skeletons (`editor/app/state/sheet-doc.ts:114`), which throws for a settle pose.
28. Each cell is fitted independently (`fitProjection` per pose), so figure size differs from cell to cell (a lying pose plus a 1.35 long mat renders much smaller than a standing one). For a practice sheet a shared stature scale is needed (my inference from the code).
29. Caption cues and descriptions are not wrapped (`scene.ts captionBlock`, `sheet-page.ts header`); only the title shrinks (`fitText`, glyph width guess 0.56).
30. Missing for a teacher: notes and cues printed, repeats of a block/section ("x3"), flows/rounds, durations or minutes, breath counts per side as words, props per step, per-step variation/camera/style override, header fields (class, date, level, teacher), logo, legend for the breath glyphs, forced page breaks, A5/booklet, list layout (figure + text), multi-line text, vector PDF without a browser.

### Q8. Purity and dependencies

31. Node only: `render/raster.ts` (`@resvg/resvg-js`, returns `Buffer`; also `svgo`), `viewer/html.ts` (`node:fs`), `export3d/gltf.ts:36` `exportGlb`/shims (`Buffer`), `library/index.ts`, `model/load.ts`, `src/cli/*`, `scripts/*`. DOM: only `viewer-src/main.ts` (and editor). three: `src/three`, `src/export3d`, `viewer-src`. WASM: `physics/world.ts` only. Everything else in `render`, `props`, `physics/settle.ts` math is pure.
32. Dependencies (grep of import lines):
    - `d3-path`: `render/{annotations,hand,anatomy}.ts`. Trivial to replace with a 30 line path builder. It does not round; callers call `num()` by hand.
    - `d3-shape`: `render/figure.ts:1` only (torso spline, default 3 digits). Replace with ~15 lines.
    - `perfect-freehand`: `render/hand.ts` only. Core of the look, zero dependencies; keep but pin exact or vendor, because any version change changes every bone's bytes.
    - `svgo`: `render/raster.ts` `optimizeSvg` only, CLI `--optimize`. Move to cli or delete.
    - `culori`: imported nowhere. Remove.
    - `gl-matrix`: only `core/{vec2,vec3,quat}.ts`. Replaceable with a small own module; decide before goldens (floats change).
    - `@resvg/resvg-js`: `raster.ts`; belongs to cli.
    - `preact`, `@preact/signals`: app.
33. Target packages: engine = `core, model, anatomy, props, render (without raster.ts), standards, sheet files, solve (sync part)`; three = `three, export3d, viewer, viewer-src, scripts/build-viewer`; physics = `physics`; cli = `cli, raster.ts, library loading, model/load`; library = `poses/`.
    Blockers: (a) `render/index.ts` re-exports `raster.js`; (b) `model/sheet.ts:2` imports `render/styles` (format depends on output); (c) `solve.ts` dynamic-imports `./physics/settle.js` (engine -> physics) and `renderSvgNode` knows `pose.physics` (`scene.ts:180`); (d) `viewer/html.ts` `BUNDLE_URL = '../../dist/viewer/viewer.bundle.js'` relative to the package root, and it calls `renderSvg`; (e) `export3d` returns `Buffer`; (f) `src/index.ts` exports library, load, raster, three, viewer in one barrel; (g) `viewer-src` and `scripts` import `../src/...` paths; (h) editor imports 13+ deep paths through the alias `@asanakit/*`; (i) `muscles.ts` (anatomy) contains view logic used by render.

### Q9. CLI

34. Commands (13):
    - `render <pose>`: -o (.svg/.png/.html), common options.
    - `sheet [poses...]`: -o, -c/--columns, --sequence, --all, --sheet-title, --numbered, --spec, --paper, common.
    - `sequence <id>`: -o dir, --format, common.
    - common (`render.ts:80-97`): -s/--style, -w/--width, -h/--height, --camera, --settle, --left-color, --right-color, --joints, --title, --caption, --muscles, --no-muscles, --background, --optimize, --scale, --lib.
    - `list` (-d, --json, --lib), `validate <files...>`, `lint [poses...]` (--lib), `schema [pose|sequence]` (no sheet schema), `vocab`.
    - `gltf <pose>` (-o, --settle, --lib), `keypoints <pose>` (-f, --normalize, --lib), `landmarks <pose>` (--lib).
    - `view <pose>` (-o, --camera, --settle, --open, --lib), `html [poses...]` (-o, --all, --sequence, --title, --settle, --open, --lib).
35. `src/cli` is not wiring only. Leaked logic: `writeSheetSpec` (skeleton cache, pagination, output naming, `render.ts:106-139`); sequence expansion with dedupe and `-right` ids (`view.ts posesFor`); sequence file naming (`render.ts` sequence action); style override building (`render.ts:41-52`); output format dispatch by extension (`render.ts write`, `export.ts`); lint counting and report (`info.ts:65-95`); list JSON shape and vocab incl. a hardcoded `jointAxes` list that duplicates the schema (`info.ts`); camera string parser (`resolve.ts:51-86`); `openFile`.
36. CLI bugs from code: any extension other than `.png`/`.html` silently writes SVG (`-o a.pdf`, `--format jpg`); multi-page `.svg/.png` without an extension overwrites one path (`render.ts:136`); `keypoints` and `landmarks` ignore `physics`; `validate` help says it exits on first problem, it only parses; `render .html` ignores style and all other options; PNG sheet pages default to about 96 dpi (zoom 1 on a mm sized SVG, my inference); `-h` is taken for height; `--width` accepts non-integers.

### Q10. Determinism

37. Guaranteed by: `num()` 3 decimals, stable depth sort, hash noise instead of random (`hand.ts noise`), no dates in any output, insertion-ordered keys, fixed tessellation in three, `three` pinned exact.
38. Tested by: two renders in one process (`svg.test.ts`, `hand.test.ts`, `camera.test.ts`, `raster.test.ts`, `sheet-pages.test.ts`, `gltf.test.ts`), settle twice. No stored goldens.
39. Can break: system fonts in PNG; `perfect-freehand`, `d3-*`, `svgo` have caret ranges in `package.json` (lockfile does not protect npm consumers); `localeCompare` sort uses the host locale (`figure.ts:135`); `Math.sin(seed*12.9898)*43758` amplifies last-bit engine differences (my inference: Safari/Firefox app output could differ from Node at rounding edges); three upgrade changes the GLB generator string and buffers; raw floats in `translate()` and viewBox of sheets (stable in IEEE, but not `num()`ed); physics is per machine by design; viewer HTML embeds the esbuild bundle and version.

### Q11. Viewer duplication

40. Yes, twice. Both set up Scene, white background, ambient + directional light, GridHelper, PerspectiveCamera, WebGLRenderer, OrbitControls, resize observer, render loop, `buildFigureScene`, orbit angle math: `viewer-src/main.ts` (FOV 40, distance 2.3, grid 2.4/24, ambient 1.1, two directionals, ignores camera roll, no pole clamp) versus `editor/app/three/viewer.ts` (FOV 38, radius 2.4, grid 4/40, ambient 1.15, roll via CSS, pole clamp, picking). The same pose looks different in the two. One `createViewer` in `packages/three` with optional edit callbacks solves it. Side note (outside scope): `viewer.ts setFigure` removes the old group without disposing geometries or materials, so GPU memory grows during drags.
41. `viewer/html.ts` also builds the payload twice (`payloadFor` and inline in `buildViewerHtml`), has two page templates, and breaks global UI rules: `:hover` at lines 80 and 88, fonts 11-14 px at 75-91 and 208-209.
42. `escapeHtml` exists twice (`render/printable.ts:3`, `viewer/html.ts`) plus `escapeText` in `render/svg.ts`; `boundsOf` in `render/camera.ts`, `project.ts boundsOfPoints`, `physics/settle.ts`.

### Q12. Size and style rules

43. Files over 200 lines (none over 450): styles 251, cli/commands/render 251, props 236, three/scene 228, scene 226, annotations 223, viewer/html 220.
44. Functions over 30 lines (AST count, lines): info.ts:15 registerInfoCommands 107; render.ts:141 registerRenderCommands 111 (action :175 51); render/props.ts:139 renderProp 95; sheet.ts:26 renderSheetNode 83 (map :40 36); sheet-layout.ts:65 layoutSheet 78; export.ts:14 68; head.ts:103 renderHead 61; view.ts:50 56; scene.ts:175 renderSvgNode 48; viewer/html.ts:173 48; settle.ts:91 46; three/props.ts:41 45; camera.ts:66 41; sheet-page.ts:42 38; viewer/html.ts:134 37; matModel geometry.ts:48 35; scene.ts:107 35; info.ts:22 35; writeSheetSpec render.ts:106 34; three/scene.ts:129 33; anatomy.ts:59, props.ts:101, three/scene.ts:197 32 each.
45. More than 4 parameters: 0. Boolean parameters: `annotations.ts:51 strokeAttrs(dashed)`, `hand.ts:104 ruled(close)`, `three/scene.ts:163 addJointSpheres(handles)`; also optional booleans `hand.ts drawnPolygon(close = true)`, `props.ts:92 polygon(close = true)`.
46. TODO/FIXME/HACK: 0 (grep). Commented-out code: none found on full read.
47. Magic numbers (beyond finding 5): annotations.ts:85 (1.9), 106 (0.05), 117 (0.03), 151 (0.012), 155 (0.008), 177 (0.012), 178; props.ts:75-80 board plan copy, 186-187 (9, 8), 220 (0.5), 225 (1.5); scene.ts:114 (1.15), 134 (0.55); sheet.ts:34-35 (0.11, 2.2), 63-67 (0.04, 0.06, 0.038); sheet-page.ts:67,73,84,102,116-118 (mm sizes); three/scene.ts:136,145,151,153; three/props.ts:33,77; viewer-src/main.ts lights, FOV.
48. Dead or odd code: `props.ts:67` `px * 1` and `dir * dir` (wave `facing` has no effect); `geometry.ts matModel(_skeleton)` unused parameter; `MatModel.frontEdge` used nowhere outside; `render/scene.ts` `compact` + `group` double filtering.

### Q13. Test gaps

49. No golden files. No pagination tests other than 4 columns. No test for `show.cues`, notes, breath/count/side text, `printable` escaping. No test of muscle side under rotation. No annotation placement or clipping test; `point` type untested; block/strap/ground/wall 2D untested in svg tests. No torso/head depth order test. No style snapshot per style (only "contains </svg>"). No CLI tests at all and `src/cli/**` is excluded from coverage (`vitest.config.ts`). `viewer-src` untested (never executed). `buildShowcaseHtml` only via integration. `framing` test in `svg.test.ts` checks `x1=` attributes, which a stick render without annotations does not contain, so it is vacuous (my inference from the code: `Math.min()` of an empty list is Infinity and `Math.max()` -Infinity, both assertions pass). The integration test writes into `out/integration` and hardcodes surf.

## Ticket proposals

1. E0 "Golden renders". Goal: byte goldens of every yoga pose x 7 styles (SVG), one sheet per paper/orientation, one GLB per 10 poses. Files: `tests/golden/*`. Steps: script to write, test to compare, `UPDATE_GOLDENS=1`. Done: `npx vitest run tests/golden` green; editing one style token fails it. Deps: none. Size M. Must precede all byte-changing tickets.
2. E1 "Remove surfboard and wave from engine". Files: finding 16 list for `src/render/props.ts`, `src/props/geometry.ts`, `src/three/{props,scene}.ts`, `src/model/schema.ts`, `tests/props/geometry.test.ts`, `tests/render/svg.test.ts`. Done: `grep -rniE "surf|wave" src` = only "surface" words; verify green. Deps: surf poses deleted in the same or a prior commit (13 poses use the types). Size M.
3. E1 "Rewrite integration test for yoga only". Files: `tests/integration/all-formats.test.ts`, `scripts/gallery.ts`, `examples/`. Done: same formats covered with yoga poses, temp output removed after the run. Deps: 2. Size S.
4. E2 "Format no longer imports render". Move `STYLE_IDS`/`PAPER_IDS` to the format layer. Files: `src/model/sheet.ts`, `src/render/styles.ts`, `src/render/paper.ts`. Done: boundary test `model` -> `render` = 0. Size S.
5. E2 "Raster and svgo out of the engine". Files: `src/render/{raster,index}.ts`, `src/cli`, `tests/render/raster.test.ts`, `scripts/gallery.ts`. Done: importing the engine loads no native module (test). Size S.
6. E2 "Physics injected, not imported". `solve.ts` engine part sync; physics exports `solveAndSettle`; decide `physics` field (open question 1). Files: `src/solve.ts`, `src/render/scene.ts`, `src/physics`, cli. Done: dependency-cruiser rule. Size S.
7. E2 "packages/three: viewer takes the bundle as input, exports return Uint8Array". Files: `src/viewer/html.ts`, `src/export3d/*`, `scripts/build-viewer.ts`. Done: HTML builder unit test without disk. Size M.
8. E2 "One 3D viewer". `createViewer(mount, options)` used by both. Files: new `packages/three/src/viewer.ts`, `viewer-src/main.ts`, `editor/app/three/viewer.ts`. Includes dispose of old geometry. Done: grep `new WebGLRenderer` = 1. Size M.
9. E2 "CLI is wiring only". Move output planning (formats, naming, sheet spec rendering, sequence dedupe, lint report) into engine pure functions; reject unknown extensions. Files: `src/cli/**`, new engine modules, `tests/cli/*`. Done: each command file <=100 lines, tests for bad extension. Size L (split per command file).
10. E7 "Fix sheet pagination". Files: `src/render/sheet-layout.ts`, `tests/render/sheet-pages.test.ts`. Steps: property test over columns 1-8 x paper x orientation: no empty page, every cell inside limits; clamp cell height to the page. Done: test. Size S. Can be done now.
11. E7 "Print notes and cues; separate show.breath from count/side". Files: `sheet-page.ts`, `sheet-layout.ts`, `model/sheet.ts`; add text wrap helper. Done: note and cue appear in page SVG. Size M.
12. E7 "Shared figure scale per sheet". Files: `sheet-layout.ts`, `sheet-page.ts`, `scene.ts` (accept scale). Done: two cells have equal thigh length in mm. Size M.
13. E7 "Sheet spec CLI honours physics and rejects ignored flags". Files: `cli/commands/render.ts`. Size S.
14. E7 "Vector PDF without a browser". Choose a mature SVG-to-PDF library (needs research, font embedding), in cli/engine adapter. Deps: 16. Size M.
15. E5 "Muscles as 3D offsets". Offsets in the bone local frame, projected through the camera; delete `muscleInstances(azimuth)`; depth sort bellies with bones. Files: `anatomy/muscles.ts`, `render/{anatomy,figure}.ts`, `tests/render/anatomy.test.ts`. Done: yaw 0/90/180/270 x front/side test puts quadriceps on the face side. Size M.
16. E5 "Bundle one font and use it for PNG/PDF". `loadSystemFonts: false`, ship an OFL font. Done: PNG golden equal on macOS and Linux CI. Size S.
17. E5 "Body dimensions single source". One `body.ts` (bone radius per segment, head radii) used by style defaults, three, physics. Files: `render/styles.ts`, `three/scene.ts`, `physics/settle.ts`. Size S.
18. E5 "3D takes a Style". Colours/nose from tokens; decide nose (recommend: no nose, as in 2D). Files: `three/scene.ts`, `three/props.ts`. Size S.
19. E5 "Prop registry with world-space primitives". One file per prop: `bounds`, `primitives(skeleton)`; generic SVG projector and mesh builder; convert mat, block, strap, wall, ground. Done: every schema prop type has a mesh (test loops the union). Deps: 2. Size L -> split: 19a mat+block, 19b strap+wall+ground.
20. E5 "Add bolster, chair, blanket" (one ticket each, one file + schema + golden). Deps: 19. Size S each.
21. E5 "Depth: props and joints join the painter sort; occlusion halo for crossing limbs; torso/head order tests". Files: `render/{figure,scene}.ts`. Deps: 19. Size M.
22. E5 "Hands and feet shapes" then "tapered limbs and torso volume" (two tickets). Files: `render/figure.ts` split into `render/body/*`, three equivalents. Deps: 17, 1. Size M each.
23. E5 "Annotations correct and bounded". True 3D joint angle for `angle`; bounds include text estimate, arc, control point; marker emitted only when used with per-document unique id. Files: `render/annotations.ts`, `scene.ts`. Done: clip test and camera-invariance test. Size M.
24. E4 "Dependency diet". Remove culori, d3-path, d3-shape (own path builder using `num`), svgo (or cli only); pin or vendor perfect-freehand; replace `localeCompare` with `<`. Done: goldens unchanged or re-blessed with visual check; `npm ls`. Deps: 1. Size M.
25. E4 "Split long functions" (renderProp disappears with 19; layoutSheet, renderSheetNode, renderHead, CLI registers, viewer templates incl. removing hover and sub-16px text). Size M.

## Open questions the code cannot answer

1. Keep physics at all? 0 of 121 poses use `physics: settle`. Recommendation: keep `packages/physics` as an opt-in render option, remove the `physics` field from format v3.
2. Contact sheet (`sheet.ts`) and paper sheet (`sheet-layout/page`) are two layout systems. Recommendation: one (paper sheet) with a "poster/grid" layout option; delete `sheet.ts` in E7.
3. Are annotations worth keeping with 0 users? Recommendation: keep (PLAN E5 wants alignment lines and breath), but redefine them in v3 anchored to landmarks only (drop raw picture-plane points, which are camera dependent).
4. 3D output for yoga teachers: needed in studio? Recommendation: keep viewer for editing, treat GLB as optional in `packages/three`.
5. PDF route. Recommendation: browser print stays for the studio, a PDF writer in cli only.

## Contradictions with PLAN.md

- "Deterministic output stays ... checked against goldens": there are no goldens today, and PNG depends on system fonts.
- PLAN puts "SVG render, sheet layout" in a pure engine: needs raster.ts removed and the model/render cycle cut first.
- `packages/three` also needs the engine's `renderSvg` (showcase gallery); fine for the dependency direction.
- E5 should start with correctness bugs (muscles, pagination, ignored notes/cues, annotation angles), not only proportions.
