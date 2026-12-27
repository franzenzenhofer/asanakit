# E2 - Split the engine from the app

Goal: one repo, six packages, one direction of dependencies, enforced by a tool. The app uses only what the
packages export. The engine runs unchanged in a browser and in Node.

Target shape (npm workspaces):
- `packages/engine`: format, rig, solver, anatomy checks, props, SVG render, sheets, pose and sheet
  operations, keypoint export. Pure TypeScript: no DOM, no Node built-ins, no WASM, no native module.
- `packages/library`: the yoga poses and sequences as data plus a generated index module. Nothing else.
- `packages/three`: 3D scene, the one interactive viewer, GLB export, the offline viewer HTML.
- `packages/physics`: Rapier settling, opt-in.
- `packages/cli`: Node only: files, PNG, commands. Published as `@franzenzenhofer/asanakit`, the name that
  exists on npm today, and re-exports the others so existing users keep working.
- `apps/studio`: the web app. Private, never published.

What blocks the split today (import graph of 142 TS files, measured in the audit):
- `src/model/sheet.ts` imports `src/render/styles.ts` and `src/model/schema.ts` imports
  `src/anatomy/muscles.ts`: the format depends on the renderer. Folder cycle props, render, model, anatomy.
- `src/solve.ts` imports `src/physics`.
- `src/index.ts` exports everything with `export *` (201 symbols, 72 of them used by any consumer),
  including Node file loading, the native rasteriser, three and the viewer. A browser cannot import it.
- The app reaches into 16 engine modules by deep path (62 import statements in 27 files) through the Vite
  alias `@asanakit/*`.
- Engine logic lives in the app: joint editing maths, YAML serialisation, sheet operations.
- `package.json` `dependencies` holds `preact` and `@preact/signals`; `npm pack` ships `dist/editor`
  (1,192 KB of 2,591 KB unpacked).

Read `README.md` in this folder first. Goldens (E0-06, E0-07) must stay byte-identical through every ticket
of this epic: nothing here may change a picture.

## E2-01 The format stops importing the renderer
- Goal: `src/model` imports only `src/core`.
- Why: format -> engine -> outputs is the one allowed direction.
- Files: `src/model/vocabulary.ts` (new: `STYLE_IDS`, `PAPER_IDS`, `MUSCLE_IDS` and their types),
  `src/model/sheet.ts`, `src/model/schema.ts`, `src/render/styles.ts` (typed as `Record<StyleId, Style>`),
  `src/render/paper.ts`, `src/anatomy/muscles.ts` (keeps only geometry, keyed by the ids).
- Steps: move the id lists; the tables in render and anatomy are typed against them so a missing entry is a
  compile error.
- Proof: `grep -rn "from '../render\|from '../anatomy" src/model` is empty; `npm run verify`.
- Depends on: E1-05. Size: S.

## E2-02 Physics is passed in, not imported
- Goal: the engine's solve is synchronous and knows nothing about physics.
- Why: `src/solve.ts` lazy-imports `src/physics/settle.ts`, and `src/render/scene.ts` reads `pose.physics`.
- Files: `src/solve.ts`, `src/render/scene.ts`, `src/physics/index.ts`, `src/cli/commands/render.ts`,
  `src/cli/commands/view.ts`, `src/cli/commands/export.ts`, `tests/physics/settle.test.ts`.
- Steps: `solvePose(pose)` returns the kinematic skeleton; `src/physics` exports `settlePose(pose)` that
  solves and settles; the CLI picks one. Render functions take a skeleton and never solve with physics.
- Proof: `grep -rn "physics" src/solve.ts src/render` is empty; `npm run verify`.
- Depends on: E2-01. Size: S.

## E2-03 Node code leaves the engine folders
- Goal: nothing under core, model, anatomy, props, render, standards imports `node:*` or a native module.
- Why: `src/render/index.ts` re-exports `raster.ts` (resvg, svgo); `src/model/load.ts` and
  `src/library/index.ts` read the file system.
- Files: `src/render/index.ts`, `src/render/raster.ts` and `src/model/load.ts` (both move with `git mv`),
  `src/cli/raster.ts` (new, the moved rasteriser), `src/cli/load.ts` (new, the moved loader plus directory
  walking), `src/library/index.ts` (keeps only the pure `buildLibrary(files)`), `src/index.ts`,
  `scripts/gallery.ts`, `tests/render/raster.test.ts`.
- Steps: `buildLibrary(files: {path, text}[])` returns `{poses, sequences, problems}` and reports every
  problem instead of stopping at the first; the CLI feeds it from disk.
- Proof: a test walks the import graph from the engine folders and fails on any `node:` specifier or on
  `@resvg/resvg-js`, `svgo`, `three`, `@dimforge/rapier3d-compat`; `npm run verify`.
- Depends on: E2-02. Size: M.

## E2-04 The boundaries are checked by a tool
- Goal: `npm run deps` fails on a forbidden import or a cycle, and `verify` runs it.
- Why: nothing enforces any boundary today.
- Files: `.dependency-cruiser.cjs` (new), `package.json`.
- Steps: add `dependency-cruiser` (dev). Rules: core imports no other folder of the repo; model imports no
  other folder than core (npm packages stay allowed in both); an engine folder imports only engine folders,
  so never cli, three, export3d, viewer, physics or editor, and no `node:*` and no native, WASM or 3D
  package; no cycles; nothing imports `editor/` (its tests may); every import resolves. Checked with:
  dependency-cruiser is mature and maintained; own script not needed.
- Proof: `npm run deps` reports 0 violations; planting `import '../render/styles.js'` in `src/model/pose.ts`
  makes it fail.
- Depends on: E2-03. Size: S.

## E2-05 Workspace root and `packages/engine`
- Goal: the engine is its own package with its own gates, and its tests sit next to the source.
- Why: the unit that must live 30 years gets a border.
- Files: `package.json` (root: `private`, `workspaces`), `tsconfig.base.json` (new),
  `packages/engine/package.json` (new, name `@franzenzenhofer/asanakit-engine`), `packages/engine/tsconfig.json`
  (new), `src/core`, `src/model`, `src/anatomy`, `src/props`, `src/render`, `src/standards`, `src/solve.ts`
  (move with `git mv` to `packages/engine/src/`), their tests from `tests/` (move to `*.test.ts` next to the
  source), `tests/golden` (moves to `packages/engine/golden/`), `vitest.config.ts`, `eslint.config.js`,
  `.dependency-cruiser.cjs`.
- Steps: `exports` with a source condition for development (`"asanakit-source": "./src/index.ts"`) and
  `dist` for consumers; TypeScript project references; test files excluded from the emit and from coverage.
  Runtime dependencies of the engine after this ticket: `zod`, `yaml`, `gl-matrix`, `d3-path`, `d3-shape`,
  `perfect-freehand` (E4 reduces the list).
- Proof: `npm run verify` at the root; same number of tests as before the move; goldens unchanged; no
  `*.test.*` file in `packages/engine/dist`.
- Depends on: E2-04. Size: L. Split: (a) root, package skeleton and the source; (b) the tests and
  `tests/golden` move next to the source, and `packages/engine/src/model` becomes `src/format`.
- An engine test imports only the engine and `vitest`, so `npm test -w packages/engine` runs alone. A test that
  needs the bundled poses, the CLI, `three` or the app stays under `tests/` and imports the engine by name:
  `tests/render/sheet-pages.test.ts`, `tests/render/last-bit.test.ts`, `tests/three/` and `tests/golden/`. The
  scripts that write the goldens stay in `scripts/` for the same reason; the stored files are in
  `packages/engine/golden/`.
- For every package that follows: list its `tsconfig.build.json` under `references` in the root
  `tsconfig.build.json`, and give its `exports` the condition `asanakit-source`. Give it a
  `vitest.config.ts` with a name of its own; the root run finds it.

## E2-06 `packages/library`: the poses as data
- Goal: one package that any bundler, a browser and Node can import, with the raw YAML and a generated index.
- Why: the pose list is loaded three ways today (`src/library/index.ts` from disk,
  `editor/vite-plugin-poses.ts` as a virtual module, `tests/editor/virtual-poses-node.ts`).
- Files: `poses/` (moves to `packages/library/poses/`), `packages/library/package.json` (new),
  `packages/library/src/` (new: the index as development sees it), `packages/library/scripts/build-index.ts`
  (new), `src/library/index.ts` (moves to `packages/engine/src/library/`), `editor/vite-plugin-poses.ts`
  (delete), `editor/vite-plugin-library.ts` (new), `editor/vite-plugin-pose-count.ts`, `src/cli/load.ts`,
  `editor/app/types/` (the virtual module declaration, delete), `tests/editor/virtual-poses-node.ts` (delete),
  `editor/app/state/library.ts`, `vitest.config.ts`, `editor/vite.config.ts`.
- Steps: the build writes `dist/index.js` exporting `files: readonly {path, text}[]`; `exports` also exposes
  `./poses/*` for raw access; the engine's `buildLibrary` consumes `files`.
- One reader, `packages/library/src/read-files.ts`: the condition `asanakit-source` leads to an index that reads
  the folder when it is imported, and the build writes what the reader gives into `dist/index.js`. A browser
  cannot read a folder, so the app's build puts the text of that same module in the place of the source
  (`editor/vite-plugin-library.ts`), and stops when `buildWholeLibrary` finds a problem.
- Proof: a Node test and the app build load the same number of poses and sequences; `npm run verify`.
- Depends on: E2-05. Size: M.

## E2-07 `packages/three`: scene, GLB, viewer page
- Goal: everything that needs `three` lives in one package.
- Why: `three` is 0.x and pinned exactly; 3D output is replaceable, pose files are not.
- Files: `src/three`, `src/export3d`, `src/viewer`, `viewer-src`, `scripts/build-viewer.ts` (move to
  `packages/three/`), `packages/three/package.json` (new), their tests.
- Steps: `buildViewerHtml` takes the viewer bundle text as an argument instead of reading
  `../../dist/viewer/viewer.bundle.js` from disk; GLB export returns `Uint8Array`, not `Buffer`; the
  FileReader shim stays inside the Node-only export path; `three` and `@types/three` leave the root with E2-08,
  because the app's own viewer and `tests/editor/pick.test.ts` import them until then (as dev dependencies of
  the root, `three` at the same exact version).
- Three entries: `.` runs in a browser and in Node; `./node` has `exportGlb` and `exportGltf` for Node, which
  needs the FileReader shim; `./viewer.bundle.js` is the script a viewer page carries. A consumer resolves that
  name, reads the file and passes the text as `bundle`; the CLI does it in `src/cli/viewer-bundle.ts`.
- `@types/three` is a dev dependency of the package: it depends on a Rapier build of its own, and as a runtime
  dependency it would bring WASM to every consumer (E2-09 forbids that).
- Dependency rules: the package imports the engine by name and `three`, nothing else of the repo; nobody imports
  its inside; browser code never reaches `./node`.
- Proof: unit test builds the viewer HTML without touching the disk; `npm run verify`; GLB goldens unchanged.
- Depends on: E2-05. Size: M.

## E2-08 One interactive 3D viewer
- Goal: `createViewer(mount, options)` in `packages/three` is the only place that creates a WebGL renderer.
- Why: the viewer exists twice (`viewer-src/main.ts` and `editor/app/three/viewer.ts`) with different field
  of view, lights and grid, so the same pose looks different. The app's copy never disposes geometries or
  materials, and selecting the head throws because the head mesh is a group.
- Files: `packages/three/src/viewer.ts` (new), `packages/three/src/viewer/` (new: its parts, which run without
  WebGL and are tested in Node), `packages/three/viewer-src/main.ts`, `editor/app/three/viewer.ts` (delete),
  `editor/app/three/pick.ts` (moves into the package as `pickTarget`), `editor/app/editor/canvas3d.tsx`,
  `editor/app/editor/aim.ts` (new, until E5-19: turns a pull into a direction for `aim-bone`).
- Steps: one scene setup; optional callbacks for picking and dragging; dispose replaced meshes; render on
  demand instead of a permanent loop; mesh names become a typed `pickTarget(object)`. `three` and
  `@types/three` leave the root `package.json`, and `.dependency-cruiser.cjs` gets the rule that nobody but
  `packages/three` imports `three`. `viewer.ts` needs the DOM types, which the root `tsconfig.json` does not
  have: `packages/three/tsconfig.json` has them.
- A fourth entry, `./viewer`, for browsers only: `.` is also loaded by Node, whose type check has no DOM, and the
  Studio's 3D chunk must not bring the GLB export with it.
- Picking and pulling are events, the maths is the caller's: `onDrag` gives the bone, the joint, the point the
  bone swings around and the point in space under the finger, which is what `dragLandmark` (E5-19) takes.
- Proof: `grep -rn "new WebGLRenderer" packages/*/src packages/three/viewer-src editor` has one hit; test: after
  100 figure replacements the number of geometries and materials not yet disposed is constant (in Node, by their
  `dispose` events; the renderer's own count needs WebGL, so a browser counts the buffers once by hand); test:
  highlighting the head does not throw.
- Depends on: E2-07. Size: M.

## E2-09 `packages/physics`
- Goal: Rapier and its WASM live in one optional package.
- Why: no bundled pose uses `physics: settle`; a consumer who never settles must never download WASM.
- Files: `src/physics` (moves to `packages/physics/src/`), `packages/physics/package.json` (new), its tests,
  `src/physics.ts` (new: the entry `./physics` of the published package, which hands the package on),
  `src/cli/solve.ts`, `tests/physics/lazy.test.ts` (new), `tests/cli/without-physics.test.ts` (new).
- Rapier is loaded by the first figure that settles, not by importing the package: its script carries the WASM
  inside. It is pinned exactly, because settled results depend on its version.
- The package is a normal dependency of the CLI, which has `--settle`. Whoever takes the engine alone gets no
  Rapier. Where the package is missing all the same, `--settle` ends with an error that names it.
- Dependency rules: the package imports the engine by name and Rapier, nothing else; nobody else imports Rapier;
  nobody imports the package's inside.
- Proof: the engine and the app build contain no Rapier chunk (`tests/editor/build.test.ts`); a child process
  lists the scripts it loaded, and Rapier is among them only after settling (`tests/physics/lazy.test.ts`);
  settled landmarks are byte-identical to before the move; `npm run verify`.
- Depends on: E2-05. Size: S.

## E2-10 `packages/cli` and the published name
- Goal: `@franzenzenhofer/asanakit` is the CLI plus a re-export of the packages' public API, and its tarball
  contains no web app.
- Why: one install gives the CLI and the engine. No legacy: the exports are the new public API; names that
  existed in 0.5.0 are not kept for their own sake.
- Files: `src/cli`, `src/index.ts`, `src/physics.ts` (move to `packages/cli/src/`; the start of the command line
  becomes `bin.ts`), `packages/cli/package.json` (new, keeps the name and `bin`),
  `packages/cli/src/api-names.test.ts` and `packages/cli/api-names.txt` (new), `packages/cli/README.md` (new),
  `packages/*/LICENSE` (new), `scripts/check-packages.ts` and `scripts/consumer.ts` (new).
- Steps: the test compares the exported names, types included, with a committed list (E2-14 turns that list
  into the public API report); `files` lists only this package's `dist`.
- Takes over from the root `package.json`: `name`, `description`, `keywords`, `bin`, `main`, `types`,
  `exports` (with `./physics`), `files`, and the dependencies `commander`, `@resvg/resvg-js` and `svgo`. The
  root has been `private` since E2-05 and holds them only because the CLI's source is still there; it then
  gets a name of its own. `packages/engine` and `packages/library` are `private` too and stop being so here,
  because the CLI's tarball needs them from npm; the engine's build info file must not be in its tarball.
  `tests/library/packaging.test.ts` moves along, and the root scripts `dev` and `build` point to the new place.
- The packages ship no source maps, because the sources they lead to are not in the tarballs. `npm run build`
  empties every `dist` first, so nothing left over from an older build is packed.
- Scripts and tests of the repo use the CLI package by name, like a consumer. The tests that need a built viewer
  bundle or a whole installation stay in `tests/cli/`.
- Left in the root until E2-15, for the app: `preact`, `@preact/signals`, `zod`, the names of the three packages
  it imports, Vite with its plugins and `wrangler`.
- Proof: the name test; `npm pack --dry-run --json -w packages/cli` lists no `editor` path; `npx asanakit
  lint` works from the packed tarball; `npm run check:packages` proves this and more in an empty folder.
- Depends on: E2-06, E2-07, E2-09. Size: M.
- After an outside review (2026-12-27): `npm run check:packages` takes the entries from the manifests and imports every one, refuses a tarball that
  lacks a file its manifest names, and `npm run build -w packages/cli` is the build of the whole repository, because the CLI alone would leave
  the library with its development file. All packages need Node 22.13, the oldest that every package in the lockfile accepts, and CI
  runs exactly that one with `npm ci --engine-strict`.

## E2-11 Pose editing is an engine operation
- Goal: reading and writing a joint, mirroring an edit to the other side, aiming a bone, switching a bone
  between joint angles and a direction are pure engine functions.
- Why: this maths lives in `editor/app/state/actions.ts` and `editor/app/state/joints.ts`. Switching a bone
  to a direction produces an invalid pose in 13 of 734 cases on the bundled poses (13 of 656 without the
  surf poses) and drops twist. Switching back forgets the posture, and dragging a bone that has joint angles
  gives an invalid pose.
- Files: `packages/engine/src/edit/` (new: `joints.ts`, `actions.ts`, `bone.ts`, `solved.ts`, `adjust.ts`,
  `blank.ts`, `default-prop.ts`), `packages/engine/src/anatomy/decompose.ts` (new), `tests/edit/` (new),
  `editor/app/state/actions.ts`, `editor/app/state/joints.ts`, `editor/app/state/doc.ts`,
  `editor/app/editor/props-panel.tsx`, `tests/editor/state.test.ts` (moves next to the new source).
- Steps: move, then fix: at the pole the azimuth is written as 0, twist is kept. Add `adjustJoint(pose,
  bone, channel, delta)`: one step in degrees, limited to the range, for a bone given by joint angles or by
  direction. The app keeps a thin adapter that dispatches into the engine reducer.
- Proof: test over every bundled pose and every bone: switching to a direction and back gives 0 schema errors and
  the same landmarks within 1e-6; moved tests green.
- Four feet are aimed further to the side of the shin than any joint angles reach (0.974 to 0.999 of the
  foot's length, the limit is cos 20 = 0.940): utthita-parsvakonasana and ardha-chandrasana left, skandasana
  both. Switched to joint angles they get the nearest direction; the toe moves 0.011 to 0.028 statures.
- Depends on: E2-05. Size: M.

## E2-12 The engine writes files, not the app
- Goal: `serializePose`, `serializeSheet`, `serializeSequence` in the engine produce the one canonical text.
- Why: the engine can parse but not write; key order lives as lists in `editor/app/state/serialize.ts`, a
  second copy of the schema; 7 app files import `yaml` directly.
- Files: `packages/engine/src/format/serialize.ts` (new), `packages/engine/src/format/written-form.ts` (new: the
  document as plain data, driven by the schema; E3-11 hashes this), `packages/engine/src/format/yaml-text.ts` (new:
  the look of the YAML), `packages/engine/src/format/schema.ts` (the keys of a pose in the order of the bundled
  files), `packages/engine/src/format/parse.ts` (`parseAuthoredPose`, `parseAuthoredSheet`: checked, without the
  defaults filled in), `editor/app/state/serialize.ts` (delete), `editor/app/state/persist.ts`, the other app files
  that import `yaml`, `docs/AUTHORING.md`.
- Steps: key order comes from the schema definition, not from a list; defaults are not written; numbers are
  written with a fixed rule.
- Proof: parse, serialize, parse gives an equal document for every bundled pose and sequence; `grep -rn
  "from 'yaml'" editor apps` is empty.
- Depends on: E2-05. Size: M. E3-11 builds the content hash on this.

## E2-13 Sheet operations are engine operations
- Goal: add, move (also between sections), replace, duplicate and remove a step; add, rename, move and remove
  a section; build a sheet from a sequence; bundle referenced poses; one resolver for pose ids.
- Why: these live in `editor/app/state/sheet-doc.ts`; pose ids are resolved in four places with different
  order. The remix features of the Studio (E9) are built from these functions.
- Files: `packages/engine/src/sheet/` (new: `ops.ts` the edits, `resolve.ts` the one resolver, `expand.ts` a
  sheet or sequence as the steps it renders, `bundle.ts` from `editor/app/state/bundle.ts` of E0-11, `build.ts`,
  `unique-id.ts`), `packages/engine/src/format/sheet.ts` and `steps.ts` (`expandSheet` and `expandSequence` move
  to `expand.ts`), `packages/engine/src/render/sheet-layout.ts`, `packages/engine/src/library/build-library.ts`,
  `src/cli/commands/render.ts`, `src/cli/commands/view.ts`, `scripts/`, `editor/app/state/sheet-doc.ts`,
  `editor/app/state/pose-sources.ts` (new: the user's stored poses and the library, as the resolver takes them),
  `editor/app/state/pose-notes.ts` (new: the words of the app about two poses with one id),
  `editor/app/sheet/sheet-builder-page.tsx`, `editor/app/sheet/step-row.tsx`, `editor/app/sheet/step-options.ts` (new:
  what a tap on a step's options changes), `editor/app/library/opened-pose.ts` (new, out of `pose-detail.tsx`), the other app files that
  used `bundle.ts`.
- Steps: every operation takes a sheet and returns a new one; inputs are never mutated; resolution order:
  inline poses of the sheet, then the caller's own poses, then the library. An index that does not exist is an
  error. An unknown pose is an error that names every step with one.
- Decided: the last section can be removed (a sheet without sections is valid, and the engine does not invent
  a name for a new one; the app does not offer it). Inline poses stay when no step uses them any more: the copy
  may be the only one there is. `swapPose` (E7-08) removes the one it replaced.
- Proof: one unit test per operation on deep-frozen input, so a write into it throws.
- Depends on: E2-05. Size: M. E7-08 adds merge, split and compare.

## E2-14 An explicit public API
- Goal: each package has one `index.ts` with named exports and a committed API report.
- Why: `export *` exposes 201 symbols; the app needs 6 names from `anatomy/rom` that are not exported at
  all, and composes `DEFAULT_RIG`, `solveSkeleton` and `resolveFigure` by hand in three places.
- Files: `packages/*/src/index.ts`, `packages/cli/src/physics.ts`, `packages/three/src/viewer.ts`,
  `packages/three/src/scene-options.ts` (new, out of `scene.ts`), `packages/*/api.md` (new, generated),
  `scripts/api-report.ts`, `api-surface.ts`, `api-printer.ts`, `api-text.ts` (new), `tests/scripts/api-report.test.ts`
  (new: one test for all packages; it reads files and the compiler, which a test of the engine may not),
  `packages/engine/src/core/capsules.ts` (new, out of physics), `packages/engine/src/core/skeleton.ts`
  (`moveSkeleton`), `packages/engine/src/format/parse.ts` and `schema.ts`, `scripts/nested-svg.ts` (new), and the
  scripts, tests, `packages/three` and `packages/physics` that used a name which is no longer exported. Gone:
  `packages/cli/api-names.txt` with its test, `loadSequenceFile` and `loadSheetFile`, which nobody used.
- Steps: the engine surface in groups: format (`parsePose`, `parseSheet`, `parseSequence`, `completePose`,
  `completeSheet`, `serialize*`, `FormatError`, `jsonSchema`, types), vocabulary (`BONE_IDS`, `LANDMARK_IDS`,
  `MUSCLE_IDS`, `ROM`, `CAMERA_PRESETS`, `STYLE_IDS`, `PAPER_IDS`, `channelsOf`, `termFor`), geometry (`solvePose`,
  `Skeleton`, `resolveCamera`, rig queries), the body as a solid (for three and physics only; the CLI does not
  hand it on), checks and outputs (`validatePose`, `renderSvg`, `layoutSheet`, `renderSheetPages`,
  `buildPrintableHtml`, `toKeypoints`), editing (E2-11), sheets (E2-13). Raw zod schema objects, vector and
  quaternion helpers and SVG internals are not exported. The report test fails when a name or a signature
  changes without the report being regenerated (`npm run api:update`), and when an exported name mentions a type
  that is not exported.
- Decided: `buildFigureScene` is not exported. Only `packages/three` itself uses it, and without it the types of
  the CLI, and of the entries `.` and `./node` of `packages/three`, need no `@types/three`: `check:packages`
  compiles a consumer without `skipLibCheck`. Only the entry `./viewer` still needs them.
- Proof: the report test; `grep -rn "export \*" packages/*/src/index.ts` is empty.
- Depends on: E2-11, E2-12, E2-13. Size: M.

## E2-15 `apps/studio` uses package names only
- Goal: the app is a workspace of its own and imports `@franzenzenhofer/asanakit-engine`, `-library` and
  `-three`, nothing deeper.
- Why: this is the separation the whole epic exists for.
- Files: `editor/` (moves to `apps/studio/`), `apps/studio/package.json` (new: `preact`, `@preact/signals`,
  `vite`, the preset, the PWA plugin, `wrangler`), `editor/vite.config.ts` (drop the `@asanakit` alias and
  `engineTsResolver`), `editor/tsconfig.json`, `editor/app/state/entitlements.ts` (delete: `can()` returns
  true for everything), all 27 app files with engine imports, `scripts/deploy-studio.ts`,
  `.dependency-cruiser.cjs` (rule: `apps/` must not import `packages/*/src`), root `package.json`
  (`dependencies` no longer has `preact`, `@preact/signals` or `zod`), `tests/editor/` (each test moves next to its source
  in `apps/studio/app/`; the helpers and the test of the build to `apps/studio/tests/`), `apps/studio/app/state/checked.ts`
  and `apps/studio/app/editor/shown-prop.ts` (new), `scripts/check-packages.ts` (packs only what is under `packages/`).
- `zod` is a dependency of the app: it describes the app's own storage entries and backup files with it. `vite` stays in the
  root as well, because the `vitest.config.ts` of the root and of every package take a constant from it.
- The site is still written to `dist/editor` in the root, the folder that is deployed.
- `vite-plugin-library.ts` is part of the build, not of the app: Vite runs it with plain Node, where a package
  name leads to the last build. So it reaches the sources of the engine and the library by path.
- Six names the app takes from the inside of the engine are not public (E2-14), the other 79 are. In their place:
  `poseSchema` (`state/preview.ts`) and `sheetSchema` (`state/sheet-doc.ts`, `state/collection.ts`, `lib/merge.ts`)
  become `completePose` and `completeSheet`, which throw a `FormatError` with its `problems`; `propSchema`
  (`editor/props-panel.tsx`) becomes the prop of the completed pose; `radToDeg`, `len3` and `sub3` (`editor/aim.ts`,
  which E5-19 deletes) become plain `Math`.
- Steps: keep the Cloudflare Pages project name `asanakit` and the origin `asanakit.franzai.com`: a new
  origin would cut every user off from their saved work.
- Proof: `npm run deps`; `npm run build -w apps/studio`; the app's test files pass; the built file list is
  the same as before the move except for hashes.
- Depends on: E2-06, E2-08, E2-14. Size: L. Split if needed: (a) move and package.json, (b) rewrite imports.
