# asanakit

## Golden goal

**asanakit is the best asana visualization engine: declarative pose data in, deterministic 2D printouts
and explorable 3D out.** Correct physics when necessary; driveable end-to-end by AI and by CLI.

Everything in this repository serves that goal. If a change does not make the poses truer, the
pictures better, or the machine-driveability stronger, it does not belong here.

## The one rule

Poses are data, not code. If a posture looks wrong, fix the `.pose.yaml`, not the renderer.
If the renderer is wrong, there is a test missing.

## Doctrine: one 3D core, no legacy paths

- The **3D skeleton is the single source of truth**. Every pose solves to a real 3D skeleton
  (quaternion forward kinematics over the 21-bone rig).
- **2D output is always a camera projection of the 3D solve** — front, back, side, or any
  azimuth/elevation. Never add view-specific hacks (foreshortening factors, per-view sign flips,
  fake depth) to make a single angle look right; fix the rig, the pose, or the projection.
- **No backward compatibility, no legacy paths.** When the rig or the format can be made better, make it better.
- **One format version.** `docs/spec/format-v3.md` defines it, and the schemas say the same: a test compares them. The
  reader refuses every other version as a whole, with one clear error. When the format changes, the spec, the schemas and
  the bundled files change in the same commit, and no code for the old shape stays.
- **A bundled file is exactly what `serializeDocument` writes for it**, so it has no comments and no defaults; a test compares
  each. What a comment would say belongs in a field.
- **Physics is never hand-rolled.** Realistic positioning (gravity settling, ground contact) goes
  through Rapier (`@dimforge/rapier3d-compat`), opt-in, applied after the kinematic solve and
  never mutating authored pose data.

## Quality gates

```bash
npm run verify                   # typecheck + lint + tests with coverage floors + build (incl. viewer bundle) + Studio build. All must pass.
PROPERTY_SEED=7 PROPERTY_RUNS=2000 npx vitest run tests/property   # the laws on other and on more generated documents
npm run dev -- lint              # every bundled pose must be anatomically sound
npm test -w packages/engine      # the engine's tests alone, in about a second
npm test -w apps/studio         # the Studio's tests alone, its build included
npm run test:browser             # the Studio and the PDF in headless Chromium: every *.browser.test.ts. CI runs it; not part of verify, because it hangs on a Mac whose display is off
npm run build -w packages/three  # the 3D package with the viewer bundle, which `asanakit view` and `asanakit html` need
npm run check:packages           # after a build: packs every package, installs the tarballs outside the repo and uses them. Needs npm.
```

## How the code is arranged

An npm workspace. The engine, the pose library, the 3D outputs, the PDF, physics and the CLI are packages of their
own; everything else imports them by name, `@franzenzenhofer/asanakit-engine`, `-library`, `-three`, `-pdf` and
`-physics`, never by a path. The CLI is the top: no package and no page imports it, only scripts and tests.
It is published as `@franzenzenhofer/asanakit` and hands on what the others export. The Studio, the web app in
`apps/studio`, is a workspace too: private, deployed by `npm run deploy`, and built on the same public names.

During development a name leads to the source of its package through the
export condition `asanakit-source`, so nothing has to be built first and an edited pose file counts at
once. Run the CLI from source with `npm run dev -- <command>`: a bare `tsx` does not know the condition
and takes the last build of the packages.

| Path | Responsibility |
|---|---|
| `packages/engine/src/core` | vec3/quat math, the 21-bone 3D rig, joint rotations (flex/abduct/twist), the quaternion FK solver. Pure. `body.ts` is the one table of the body's measures, `body-pieces.ts` makes convex pieces of it, for the pictures, the 3D figure and physics alike |
| `packages/engine/src/format` | the ids a file may name (`vocabulary.ts`), the schemas of format 3 (zod), mirroring, `parseDocument`, the one way from a text to a document, `readBundle` for a file with several, and `contentHash`, the hash of what it says |
| `packages/engine/src/anatomy` | muscle definitions, and the validator that rejects impossible bodies |
| `packages/engine/src/render` | camera + orthographic projection, depth-sorted SVG layers (figure, muscles, props, annotations), styles. `figure-solids.ts` says what the figure of a style is made of in space, and puts it on the floor |
| `packages/engine/src/props` | one module for each prop: the world-space shapes it consists of. `registry.ts` lists them, 2D projects them and `packages/three` makes the meshes |
| `packages/engine/src/sheet` | sheets as pure functions: edits of steps and sections, inserting from another sheet, swapping a pose, comparing two sheets, packing one for a link or a file (`packSheet`), its pins and their newer drawings, `resolveSheet`, the border behind which a sheet carries all its poses, and `carriedPoses`, which says what a step shows |
| `packages/engine/src/library` | `buildLibrary`: the text of pose and sheet files in, poses, sheets and every problem out. `buildWholeLibrary` refuses a library with problems. |
| `packages/engine/src/search` | `searchPoses`: a query and poses in, the matching poses out, best first. `spelling.ts` holds the one rule that makes the usual spellings of a Sanskrit sound equal |
| `packages/engine/src/standards` | MediaPipe-33 / COCO-17 keypoint export (with real z) |
| `packages/engine/src/solve.ts` | `solvePose`: a pose in, its 3D skeleton out |
| `packages/engine/src/index.ts` | the engine's public API: every exported name, in groups with their reason. Nothing else of the engine may be used outside it. |
| `packages/engine/src/render/vendor` | code taken from others because the pictures hang on it: the pen, from perfect-freehand 1.2.3. Its licence is in `packages/engine/licenses` and ships with the engine. |
| `packages/engine/fonts` | Source Sans 3, the one font of every picture, with its licence. PNG and PDF use these files and no other font; `src/render/font.ts` lists them. Medium is there for the Studio alone, whose list is `apps/studio/src/engine/typeface.ts`. After a change of a file: `npm run font:widths` writes the letter widths the engine breaks lines with, `npm run font:notice` the outlined words the Studio shows when its typeface is missing. |
| `packages/engine/golden` | the stored skeletons, hashes and sample pictures; only `npm run golden:update` writes them |
| `apps/studio/public/schema` | the JSON Schemas served at `https://asanakit.franzai.com/schema/`, generated: only `npm run schema:update` writes the `.json` files, and a test fails when one differs from the engine. Run it after every change of the format. |
| `packages/library/poses/` | the pose data itself: `yoga/<family>/<id>.pose.yaml`, and the sheets as `sheets/<id>.sheet.yaml`. Lists are in the order of the ids, whatever the folder. |
| `packages/library/revisions` | every version of every pose that was ever on `main`, named by its content hash, so a sheet keeps its drawing. Only `npm run revisions:update` writes it, in the commit that changes a pose; a test fails without it. `getRevision` of the entry `/node` reads one, the Studio serves them at `/revisions/`. |
| `packages/library/src` | `files`: every pose and sheet file with its text, read from the folder. `scripts/build-index.ts` writes the same list into `dist/index.js` for consumers; the Studio's build puts it into the app. |
| `packages/three/src` | `scene.ts` and `props.ts`: skeleton and style → three.js scene graph, shared by export and viewer, with no measure or colour of the figure of its own. `gltf.ts`: GLB/glTF export via three's GLTFExporter. `html.ts`: self-contained offline pages, fullscreen viewer and showcase (pose picker, inline SVG gallery); the caller passes in the text of the viewer bundle. |
| `packages/three/src/viewer.ts` | the entry `@franzenzenhofer/asanakit-three/viewer`, for browsers only: the one interactive viewer, used by the viewer page and the Studio. Its parts in `src/viewer/` run without WebGL and are tested in Node. |
| `packages/three/src/node` | the entry `@franzenzenhofer/asanakit-three/node`: the same export for Node, which lacks a `FileReader` |
| `packages/three/viewer-src` | browser entry of the viewer. `scripts/build-viewer.ts` bundles it into `dist/viewer.bundle.js`, exported as `@franzenzenhofer/asanakit-three/viewer.bundle.js`. |
| `packages/pdf/src` | `sheetToPdf` and `svgToPdf`: the SVG pages of the engine as the bytes of one PDF, the same in a browser and in Node. `svg-tree.ts` refuses what cannot be drawn, `same-bytes.ts` is the one file that knows the inside of pdfkit. The caller passes in the font files. Its README says which libraries were checked. |
| `packages/physics/src` | `settlePose` and `settleSkeleton`: Rapier lets a solved figure come to rest on the floor. Rapier with its WASM is loaded by the first figure that settles, never by an import of a package. |
| `packages/cli/src` | everything that needs Node: `bin.ts` and `commands/` (commander wiring), `load.ts` (reading files), `raster.ts` (PNG) |
| `packages/cli/src/index.ts` | the public API of `@franzenzenhofer/asanakit`; `physics.ts` is its entry `/physics`. |
| `apps/studio` | the Studio: `src/` is the code of the page and of its worker, `public/` what the site serves as it is, `tests/` what tests need together, the test of the build, and the ways of a teacher through the whole app (`tests/scenarios`). `npm run studio:dev` serves it, with all building blocks at `/kit/`; `npm run studio:build` writes `dist/studio`, the folder that is deployed. `vite-plugin-library.ts` runs inside Vite and is the one file that reaches into packages by path. `vite-plugin-screen-fonts.ts` makes the WOFF2 for the screen from the TTF of the engine. The icons and the picture for a link are drawn by `npm run studio:pictures`. The worker stays at `/sw.js`: installed Studios look for their update there. |
| `packages/*/api.md` | what each package exports, with signatures, written from the types by `npm run api:update`; a test compares |

## Conventions

- Maths coordinates everywhere: **y up**, x right, z toward the front-view camera; degrees in
  YAML, quaternions only inside `core`. The single y-flip into SVG space happens in
  `render/project.ts` and nowhere else.
- Determinism boundaries: solved skeletons, SVG and PNG are byte-deterministic per (pose, camera, style) on every machine. A GLB
  has the same bytes on one machine and the same scene, to 0.00001, on another. Physics-settled output is deterministic per machine
  (fixed timestep, two-run identity tested) but never golden across machines. `docs/spec/PROMISE.md` promises exactly that.
- Draw functions take one `RenderContext`, not four arguments.
- What is wrong with a document is data (`format/problem.ts`): path, line, code, what was found, what is allowed, what
  is near. Its one English line is made in `format/problem-message.ts`. No text of zod or of the YAML library reaches
  a user: `every-problem.test.ts` breaks every field in every way and fails on one that does.
- Every map of the format is made with `strictMap` (`format/strict.ts`): an unknown key is an error, an `x-` key is
  kept and never read. A test walks the schemas and fails on any other object or record.
- Styles are data. A new look is a new token set in `render/styles.ts`, never a code branch.
- TDD: write the failing test first. Every bug fix starts with a test that reproduces it. No mocks.
- An engine test is `x.test.ts` next to `x.ts` and imports nothing but the engine and `vitest`. A test that
  needs the bundled poses or the CLI lives under `tests/`. A test in `packages/three`,
  `packages/physics` or `packages/pdf` imports the engine, its own package and `three`, Rapier or `unpdf`, nothing else. A test of the
  Studio is next to its source in `apps/studio/src` and imports what the app itself may import.
- What must hold for every document, not for an example, is a law in `tests/property`. The documents are made from the
  published JSON Schema, so a new field is generated at once; a rule between two fields has its entry in `rules.ts`.
  The seed is fixed. A bug that a law finds also gets an example test next to its source.
- Files stay small (target ≤200 lines, hard max ~450); named exports; barrels per module;
  ESM with `.js` import specifiers.
- A function has at most 30 lines, blank lines and comments not counted, and the linter refuses a longer one outside tests.
  Split it by responsibility, into parts whose names say what they do; a long list becomes a table beside the function.
- The linter refuses default exports (config files may), boolean parameters, TODO comments and a switch that forgets a
  case. `tests/scripts/lint-rules.test.ts` plants each of them. Instead of `draw(line, true)`: an options object or two functions.
- Light backgrounds only. The viewer and all default styles are white/light - never dark themes.
- `three` is pinned exactly (0.x churn), and only `packages/three` imports it; addons via `three/addons/...`.
- Rapier is pinned exactly, because settled results depend on its version, and only `packages/physics`
  imports it. A CLI without that package refuses to settle; it never draws the unsettled figure instead.
- pdfkit and what it stands on are pinned exactly, because the bytes of a PDF depend on them, and only `packages/pdf` imports pdfkit.
  A PDF never shows less than the SVG: what it cannot show is an error. A new element or attribute in the SVG of the engine needs
  its line in `svg-tree.ts`, and `tests/pdf` fails until it is there.

## Authoring poses

Read `docs/AUTHORING.md`. The loop is: write the YAML, run `asanakit lint` until it is clean,
render a PNG (and orbit it in `asanakit view`), and **look at it**. Lint proves the posture is
physically possible; only your eye proves it is the right posture.
