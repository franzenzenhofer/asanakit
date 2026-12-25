# E - Tests, tooling, gates, dependencies (audit of /Users/franzenzenhofer/dev/asanakit at eea40ef = origin/main, 2026-12-25)

Raw logs: `/private/tmp/claude-501/s/059901273825/scratchpad/audit/gates/` (typecheck.log, lint.log, test.log, build.log, editor-build.log, coverage-summary.json, facts.txt, graph.txt, lint-probe.json, tsc-probe.log, pack.json, audit-prod.json, gitlog.txt).

## Summary
1. All five gates are green: typecheck, lint, 711/711 tests in 27 files, build, editor:build. `git status -s` after them shows only `?? docs/concept/` (not created by my commands; the gates wrote only ignored folders).
2. Coverage (src only, cli and index files excluded): 94.62 % statements (3,045/3,218), 89.03 % branches (690/775). `editor/` (49 TS files, 3,924 lines) and `src/cli` are not measured.
3. There is NO golden render, snapshot or hash for any pose or style. Determinism tests only compare two renders in one process.
4. Import graph: one folder cycle `props -> render -> model -> anatomy -> model`; no file cycle among value imports; nothing enforces any boundary.
5. Three edges block the planned split: `src/solve.ts -> physics`, `src/model/sheet.ts -> render/styles` (format depends on renderer), and the root barrel `src/index.ts` re-exporting three, export3d, viewer, node file loading and the native rasteriser.
6. The npm tarball ships the whole web app: `dist/editor`, 14 files, 1,192 KB of 2,591 KB unpacked (`npm pack --dry-run`).
7. npm `latest` is 0.5.0, repo says 0.6.0 (unpublished); no git tags, no changelog; 159 npm downloads last month.
8. `asanakit.dev` does not exist (DNS NXDOMAIN, curl exit 6). The `$id` in `src/model/schema.ts:305,312` points at an unregistered domain name.
9. `culori` has 0 imports; production audit shows 6 findings (5 high), direct ones `svgo` and `zod`.
10. Tests use no mocking library, leave no temp entries, but write ~13 MB into `out/integration` and rebuild `dist/viewer` from two test files in parallel.

## Inventory

### 1. Gate baseline (each run once, sequentially, exit 0)
- typecheck (`tsc` x3): about 3 s, 0 errors.
- lint (`eslint .`): about 6 s, 0 errors, 0 warnings.
- `vitest run --coverage --maxWorkers=4`: about 4 s wall (vitest: 2.97 s), 27 files, 711 tests passed, 0 failed/skipped. Log noise: svgo warns "removeViewBox is not part of preset-default" (`src/render/raster.ts:44`), rapier warns "deprecated parameters for the initialization function" (`src/physics/world.ts`).
- build (`tsc -p tsconfig.build.json` + esbuild viewer): about 1-2 s.
- editor:build: about 2 s (vite 698 ms), 12 precache entries, 1,146.64 KiB; warning: two chunks > 500 kB (index 513.51 kB / 130.10 gzip, scene 560.06 kB / 144.07 gzip).
- No vitest/vite/esbuild process left after any run (`pgrep` empty).
- `ls $TMPDIR | wc -l`: 148 before and 148 after the test run, `diff` of the listings empty. No test leaves a temp folder. (150 after all my other commands; not from tests.)

### Coverage per folder (statements %, covered/total; branches %)
src/three 85.3 (174/204), br 93.2 | src/viewer 91.4 (96/105), br 75.0 | src/render 92.9 (1400/1507), br 87.1 | src/model 94.2 (360/382), br 87.5 | src/props 97.1 (68/70), br 84.6 | src/core 99.2 (366/369), br 92.8 | export3d 100, br 77.8 | anatomy 100, br 93.5 | standards 100, br 96.4 | solve.ts 100/100 | physics 100/100.

### Coverage per file, worst first (stmt / branch)
model/load.ts 0/0; three/props.ts 67.53/87.5; render/props.ts 71.65/80.85; render/scene.ts 84.43/83.78; render/figure.ts 86/94.87; render/paper.ts 90/50; viewer/html.ts 91.42/75; model/parse.ts 93.75/80; render/annotations.ts 95.33/85; model/schema.ts 95.65/64.28; three/scene.ts 96.06/94.44; props/geometry.ts 97.14/84.61; render/sheet-page.ts 97.47/69.23; core/skeleton.ts 97.72/91.93; render/styles.ts 99.35/66.66; then 100 % statements with branches: core/angles 66.66; export3d/gltf 66.66; render/raster 80; render/hand 84.84; anatomy/rom 85.71; core/rig 85.71; render/sheet 87.5; export3d/shims 88.88; render/sheet-layout 88.88; render/head 89.65; core/camera 90; anatomy/validate 93.33; core/vec2 94.11; render/anatomy 95.45; standards/keypoints 96.42; 100/100: solve, anatomy/muscles, core/head, core/joints, core/quat, core/types, core/vec3, model/pose, model/sheet, model/steps, physics/rapier-types, physics/settle, physics/world, render/camera, render/context, render/printable, render/project, render/svg.

### 2. Test organisation
- All tests live in `tests/` (27 `*.test.ts` + `tests/editor/virtual-poses-node.ts`, 2,451 lines), mirroring src folders. 0 test files next to source. The owner rule is `*.test.ts` next to the source (ticket T8).
- 479 of 711 tests are per-pose table tests (`tests/library/integrity.test.ts` 231, `library.test.ts` 248).
- Editor: only 2 test files (`tests/editor/state.test.ts`, `pick.test.ts`); no component test, no browser test.
- Golden/snapshot: grep for `toMatchSnapshot|toMatchInlineSnapshot|toMatchFileSnapshot|golden|sha256|createHash` finds 0 goldens (one comment, `tests/render/hand.test.ts:46`).
- Determinism tests (same process): `tests/render/svg.test.ts:19`, `render/raster.test.ts:22`, `render/camera.test.ts:93`, `render/sheet-pages.test.ts:57`, `export3d/gltf.test.ts:65`, `core/skeleton.test.ts:203`, `physics/settle.test.ts:21`, `integration/all-formats.test.ts:169`.
- Mocks/stubs/spies: grep `vi\.|jest\.|mock|stub|spyOn|fake` in tests: 0 uses (1 hit is prose, `physics/settle.test.ts:47`). Two borderline substitutions, neither a mocking API: (a) `vitest.config.ts:13` aliases `virtual:asanakit-poses` to `tests/editor/virtual-poses-node.ts` (reads the same real files); (b) `editor/app/state/kv.ts:8` `memoryKV`, an in-memory implementation that lives in production code for tests (`tests/editor/state.test.ts:8`). my inference: (b) is a test double; acceptable as a real port implementation, or move it into the test.
- Slow tests: whole PNG contact sheet 1,437 ms, surf SVG+PNG 585 ms, sheet-pages file 541 ms, raster 475 ms, state 325 ms. Nothing slow.
- Disk writes: only `tests/integration/all-formats.test.ts` (`rm` + `mkdir` + 14 `writeFile` lines into `out/integration`, inside the repo; 13,216 KB per `du -sk`). `out/integration` is gitignored and wiped per run.
- `tests/viewer/html.test.ts:28` and `integration/all-formats.test.ts:44` both call `buildViewerBundle()`, writing the same `dist/viewer/viewer.bundle.js` from parallel workers. my inference: possible flake (one reads a half-written file).
- Surf in tests: 7 files (`rom`, `geometry`, `all-formats`, `integrity`, `pose`, `svg`, `library`), 43 matching lines. `integrity.test.ts` asserts `>= 120` poses and `>= 13` surf; E1 breaks it.

### 4. Dependencies (lock version, latest, weekly downloads, licence; users; owner; verdict)
Runtime (14):
- `@dimforge/rapier3d-compat` 0.19.3 (latest 0.21.0, 2026-09-25; 25.6 M; Apache-2.0). 1 file `src/physics/world.ts`. physics. KEEP, isolated already; optional for users (opt-in package). WASM binary is the 30-year risk; it must never enter a golden.
- `@preact/signals` 2.9.3 (2.12.0, 2026-12-10; 5.1 M; MIT). 7 files in editor/app. app. Move to apps/studio; keep.
- `preact` 10.29.7 (11.3.0; 62.7 M; MIT). 38 import statements, all editor/app. app. Move to apps/studio; keep (11 is a major upgrade ticket, not urgent).
- `@resvg/resvg-js` 2.6.2 (2.6.2, published 2024-03-26; 10.1 M; MPL-2.0). 1 file `src/render/raster.ts`. cli. ISOLATE in packages/cli. Native binaries, no release in 33 months: replaceable by `@resvg/resvg-wasm` or browser canvas later.
- `commander` 14.0.3 (15.1.0; 790 M; MIT). 5 files src/cli. cli. KEEP (healthy); replaceable by `node:util.parseArgs` only with real work, not worth it.
- `culori` 4.0.2 (4.0.2; 8.1 M). 0 imports (grep over src, editor, viewer-src, scripts, tests, docs, README: 0). REMOVE.
- `d3-path` 3.1.0 (3.1.1; 143 M; ISC). 3 files (`render/anatomy|annotations|hand.ts`). engine. REPLACE with own ~30 line path builder (output is SVG path strings; golden protects it).
- `d3-shape` 3.2.0 (3.2.1; 142 M; ISC). 1 file `render/figure.ts` (`line`, `curveCatmullRomClosed`). engine. REPLACE with own closed Catmull-Rom to Bezier function (~40 lines), goldens first; the byte output of the engine must not depend on a third party's curve code.
- `gl-matrix` 3.4.4 (3.4.4, 2025-08-08; 17.7 M; MIT). 3 files `core/quat|vec2|vec3.ts`, already behind own API. engine. REPLACE with own math (~80 lines): maths is timeless, the wrapper already forces Float64 via a global `glMatrix.setMatrixArrayType(Array)` side effect (`src/core/vec3.ts:15`).
- `perfect-freehand` 1.2.3 (1.2.3; 5.7 M; MIT; single maintainer small lib, my inference). 1 file `render/hand.ts`. engine. KEEP ISOLATED, or vendor (copy source with licence) so ink output can never change on upgrade. Recommend vendor.
- `svgo` 4.0.2 (4.1.0; 52 M; MIT, 7 transitive deps). 1 file `render/raster.ts:36`, used only by `asanakit render --optimize` (`src/cli/commands/render.ts:70`). cli. REMOVE (with the flag) or move to cli; high advisories.
- `three` 0.185.1 exact (0.188.0; 48 M; MIT). `src/export3d/gltf.ts`, `src/three/*`, editor/app/three, viewer-src, 2 tests. three. KEEP, isolate in packages/three, keep exact pin. 3D output is replaceable, pose files are not.
- `yaml` 2.9.0 (2.9.1; 327 M; ISC). `src/model/parse.ts` + 7 editor files. engine (format) + app. KEEP, but editor should call engine serialise/parse instead of importing yaml directly.
- `zod` 4.4.3 (4.6.7; 470 M; MIT). `src/model/schema.ts`, `sheet.ts`, type in `parse.ts`. engine format. ISOLATE behind the format module; the published JSON Schema, not zod, is the contract. Upgrade to >= 4.6.6 (advisory).
Dev (16): `@eslint/js` 9.39.5 (10.0.1), `eslint` 9.39.5 (10.17), `typescript-eslint` 8.63.0, `typescript` 5.9.3 (7.1.2), `vitest` 3.2.7 + `@vitest/coverage-v8` 3.2.7 (5.1.2): root tooling, keep, upgrade ticket. `tsx` 4.23.0 (scripts, `npm run dev`): keep. `esbuild` 0.28.1 (`scripts/build-viewer.ts`, also reached by 2 tests): three. `vite` 7.3.6, `@preact/preset-vite` 2.10.5, `vite-plugin-pwa` 1.3.0, `wrangler` 4.110.0: app. `@types/node` 24.13.3: cli (CI runs Node 22, engines says >=20). `@types/three` 0.185.1: published `dist/three` d.ts imports `three`, so TS consumers need these types: dependency or optional peer of packages/three. `@types/d3-path`, `@types/d3-shape`: die with d3.
Unused: only `culori`. `npm audit` (all): 41 findings (4 critical, 16 high, 20 moderate, 1 low). `--omit=dev`: 6 (5 high, 1 moderate): css-select, css-what, domutils, source-map-js, svgo (direct), zod (direct).

### 5. TypeScript / ESLint strictness
On (`tsconfig.json`): strict, noImplicitOverride, noUncheckedIndexedAccess, noFallthroughCasesInSwitch, noImplicitReturns, exactOptionalPropertyTypes, verbatimModuleSyntax, isolatedModules. `editor/` and `viewer-src/` extend it.
Off: noUnusedLocals/Parameters (0 errors if enabled for editor; root probe 0 of these), noPropertyAccessFromIndexSignature (root probe: the 6 errors are all TS4111, i.e. this flag), noUncheckedSideEffectImports, erasableSyntaxOnly, isolatedDeclarations; `skipLibCheck: true`.
ESLint enforces: recommendedTypeChecked, explicit return types, consistent-type-imports, max-lines 450 (off for tests and scripts), max-params 4, complexity 12, eqeqeq, prefer-const.
Not enforced by any tool: functions <= 30 lines, file target 200, no default export, no boolean params, no TODO comments, magic values (rule is explicitly `off`), CSS size (`editor/app/styles/components.css` is 510 lines, over the hard max), import boundaries, cycles.
Probe with the missing rules (`scratchpad/probe.eslint.config.mjs`), violations: max-lines-per-function(30) 64 (44 outside tests; worst areas editor/app components, render, cli); boolean param 8 + boolean default param 3 (`editor/app/state/actions.ts:84,101,149`, `history.ts:16` x2, `props-panel.tsx:170`, `render/annotations.ts:51`, `render/hand.ts:104,126`, `render/props.ts:92`, `three/scene.ts:167`); default export 2 (only tool configs); max-lines(200) 4 (`cli/commands/render.ts`, `model/schema.ts`, `render/styles.ts`, `tests/core/skeleton.test.ts`); TODO/FIXME 0; switch-exhaustiveness 0. 14 TS/CSS files exceed 200 raw lines. 0 `eslint-disable`/`@ts-ignore`; 3 `as unknown as` casts in src (`render/styles.ts:250`, `render/props.ts:55`, `physics/world.ts:13`).

Proposed additions:
```js
'max-lines-per-function': ['error', { max: 30, skipBlankLines: true, skipComments: true, IIFEs: true }],
'no-restricted-syntax': ['error',
  { selector: 'ExportDefaultDeclaration', message: 'Named exports only.' },
  { selector: ':function > Identifier.params > TSTypeAnnotation > TSBooleanKeyword', message: 'No boolean params.' },
  { selector: ':function > AssignmentPattern.params > Literal[raw=/^(true|false)$/]', message: 'No boolean params.' }],
'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'xxx'] }],
'@typescript-eslint/switch-exhaustiveness-check': 'error',
// overrides: '*.config.ts' allow default export; '**/*.test.ts' max-lines-per-function off
```
tsconfig: add `noUnusedLocals`, `noUnusedParameters`, `noPropertyAccessFromIndexSignature`, `noUncheckedSideEffectImports`; per package `composite` + `isolatedDeclarations`. Keep max-lines at 450 as error (200 is a target).

### 6. Architecture enforcement and import graph
No test or lint rule restricts imports (`eslint.config.js` has no `no-restricted-imports`; no test reads imports; dependency-cruiser not installed). Script: `scratchpad/graph.mjs` over 142 TS files, 0 unresolved; full file-level list in `gates/graph.txt`.
Folder edges (import statement counts):
- core -> (nothing). Good.
- anatomy -> core 9, model 1 (`anatomy/validate.ts => model/index`)
- model -> core 3, anatomy 1 (`schema.ts => anatomy/muscles`), render 1 (`sheet.ts => render/styles`, VALUE import)
- props -> core 3, model 1 (type)
- render -> core 29, model 10, anatomy 1, props 1
- three -> core 6, model 2, anatomy 1, props 1
- export3d -> core 1, three 1
- viewer -> core 2, model 1, anatomy 1, render 1
- physics -> core 3
- standards -> core 4
- library -> model 1
- solve.ts -> core 3, model 1, physics 1 (dynamic)
- index.ts -> every folder except cli and physics
- cli -> core 7, model 7, render 3, library 3, solve 3, anatomy 2, viewer 2, export3d 1, standards 1
- editor -> core 23, model 21, render 11, anatomy 5, export3d 1, three 1 (all deep module paths via `@asanakit` alias, e.g. `editor/vite.config.ts:64`)
- viewer-src -> core 2, anatomy 1, model 1, three 1
- scripts -> library 1, render 2
- engine -> editor or viewer-src: 0 edges. Good.
Cycles: folder cycle {props, render, model, anatomy}; value-import file cycles: 0.

Does PLAN.md's split cut cleanly? Not yet. Remove first:
1. `solve.ts -> physics` (engine must not know physics): `solvePose` takes an injected settle function, or `solveSettled` moves into packages/physics.
2. `model/sheet.ts -> render/styles` and `schema.ts -> anatomy/muscles`: style ids and muscle ids become data in the format module (format -> engine direction).
3. `anatomy -> model` / `model -> anatomy`: resolved by 2.
4. `index.ts` barrel: drop three, export3d, viewer, library loader, `model/load`; `render/index.ts` must drop `raster.ts` (resvg native + svgo would be in every engine consumer).
5. Node code out of the engine: `model/load.ts`, `library/index.ts:1-13` (fs + `../../poses` path), `viewer/html.ts:1,34` (reads `../../dist/viewer`). Loader goes to cli; a pure `buildLibrary(files)` stays in engine; library package is data plus an index.
6. `viewer/` and `viewer-src/` belong to packages/three (not named in PLAN.md); `export3d` too; `standards` and `props` to engine (missing in PLAN.md's list).
After that: engine <- library (data), three, physics, cli, apps/studio is acyclic. cli depends on three and physics; studio on engine, library, three.

### 7. Monorepo move
- Root `package.json`: `private: true`, `workspaces: ["packages/*","apps/*"]`; scripts `typecheck: tsc -b`, `lint: eslint .`, `test: vitest run` (vitest `projects`), `build: tsc -b && npm run build -ws --if-present`, `verify` unchanged in meaning.
- `tsconfig.base.json` + per package `tsconfig.json` with `composite: true`, `rootDir: src`, `references`; test files excluded from the emit tsconfig.
- Source consumption in dev: each package `exports: { ".": { "asanakit-source": "./src/index.ts", "types": "./dist/index.d.ts", "default": "./dist/index.js" } }`; set `customConditions` (needs `moduleResolution` bundler/NodeNext), Vite `resolve.conditions`, Vitest `resolve.conditions`. This deletes the alias and the custom resolver plugin (`editor/vite.config.ts:14-27,63-65`). Published consumers get dist.
- Names: `@franzenzenhofer/asanakit` stays as the published CLI + umbrella (bin `asanakit`, exports `.` and `./physics` re-exporting the packages); new `@franzenzenhofer/asanakit-engine`, `-library`, `-three`, `-physics` (own scope, so free; publish state not checked). `apps/studio` private. Lockstep versions.
- Existing users: `.` keeps the same export names (add an API report test comparing export names against today's `dist/index.d.ts`), `./physics` kept, `bundledLibraryPath()` must resolve to the library package's poses.
- Published state: versions 0.1.0-0.5.0, all on 2026-07-12; `latest` = 0.5.0 (255 files, 1,124 KB unpacked). Repo 0.6.0 not published.

### 8. Release hygiene
- No CHANGELOG, `git tag` empty (also `git ls-remote --tags origin` empty), 0.x minor bumps as commit subjects (`v0.2.0` docs, v0.4.0, v0.5.0, v0.6.0).
- CI `.github/workflows` : ubuntu, Node 22: ci, typecheck, lint, test, build, `dist/cli/index.js lint`. Missing: editor:build, coverage thresholds (`npm run test` does not check them), dependency audit. Last 5 runs success.
- `deploy` script uses `--commit-dirty=true` and does not require HEAD == origin/main (`package.json` scripts).
- 50 commits, 2026-07-12 to 2026-07-13. Touching: src 34, tests 25, editor 19, poses 13, other 23. engine-only (no editor) 24, app-only 9, both 10, neither 7. Churned lines: src 8,727; editor 5,817; poses 7,675; tests 2,993; other 41,590 (includes lockfile and generated images).

### 9. Hosts
- `dig +short asanakit.dev`: empty; `dig asanakit.dev`: status NXDOMAIN (SOA of `.dev`); `curl -sI https://asanakit.dev`: exit 6, no output. The domain does not resolve; not registered (my inference from NXDOMAIN at the TLD).
- `curl -sI https://asanakit.franzai.com`: `HTTP/2 200`, `content-type: text/html; charset=utf-8`, `server: cloudflare`.
- `curl -sI https://asanakit.franzai.com/schema/pose-v2.json`: `HTTP/2 200` but `text/html` (SPA fallback): no schema is served anywhere.

### 10. Repo hygiene
- `examples/`: 26 tracked files (13 SVG+PNG pairs), 1,240 KB, generated by `scripts/gallery.ts`; last committed at v0.5.0 (0157dfa, 2026-07-12) while 13 later commits changed `src/render` or `poses` (ink, hands, head). README images are stale. Includes `surf.*`.
- `out/`: 123 files, 18,570 KB, ignored, 0 tracked. `out/chk` (1,900 KB du) and `out/showcase` (3,308 KB) are July leftovers no script in the repo writes (grep of scripts/tests shows only `out/integration` and `examples`); `out/integration` (13,216 KB) from tests.
- npm pack: 392 files, 654 KB packed, 2,591 KB unpacked: dist/editor 1,192, dist/viewer 617, dist/render 179, poses/yoga 168 (112 files), poses/surf 20 (13), dist/model 117. 112 `.map` files sit in dist, while `src` is not shipped, so maps point nowhere (my inference).
- `.gitignore`: node_modules, dist, coverage, out, *.log, .DS_Store. `.wrangler/` exists and is not listed (not shown as untracked, my inference: self-ignored). `AGENTS.md` is a symlink to CLAUDE.md.

## Findings
1. No golden safety net (section 3 below). Refactoring render or maths today can change every picture with 711 green tests. Sure.
2. Only `stick` is rendered per pose (`tests/library/library.test.ts`, assertion `toContain('</svg>')`); other 6 styles are never rendered across the library. Sure.
3. PNG output is machine dependent for text: `renderPng` sets `loadSystemFonts: true` (`src/render/raster.ts:27`), contradicting its own comment "byte-identical to CI" and CLAUDE.md's PNG determinism claim. Sure about the flag; byte difference across machines not checked.
4. Sort by `localeCompare` without locale in the draw order (`src/render/figure.ts:135`) makes SVG bytes depend on the ICU locale in ties. my inference; use code-point compare.
5. Published tarball contains the web app (see summary 6); `npm publish` runs `verify` which builds the editor into `dist/editor` immediately before packing (`package.json` prepublishOnly + `files: ["dist"]`). Sure.
6. Schema `$id` host does not exist. Sure.
7. Dependency cycle and wrong-direction edges (section 6). Sure.
8. Engine `dependencies` carry app, CLI and physics libraries (preact, signals, commander, resvg, svgo, rapier, three). Sure.
9. `culori` unused; `svgo` carried for one optional CLI flag. Sure.
10. Test run has side effects in the repo (`out/`, `dist/viewer`) and `viewer/html.ts` needs a built artifact to be testable from source; parallel double build. Sure about writes; flake is inference.
11. Function-length and boolean-param conventions are violated (44 non-test functions > 30 lines, 11 boolean params) because nothing enforces them. Sure.
12. Coverage thresholds exist (`vitest.config.ts:20`, 80/80/75/80) but neither `verify` nor CI runs coverage; editor and cli are outside measurement. Sure.
13. README images stale; `out/` carries dead folders. Sure.
14. Deploy bypasses the git state (`--commit-dirty=true`). Sure.

### 3. Golden renders: what exists and the E0 design
Exists: nothing stored. Per pose: stick-style render contains `</svg>`; anatomy lint; yaml round-trip.
Measured today (built dist, 320x320, default camera of each pose, `scratchpad/golden.mjs`, `golden2.mjs`): 108 yoga poses x 7 styles (stick, anatomy, silhouette, blueprint, ink, poster, minimal) = 756 SVGs = 17,987 KB raw, 6,590 KB gzip, avg 23.8 KB, rendered twice each in 1.1 s with 0 differences. Per style for all 108: stick 2,780, anatomy 3,568, silhouette 2,709, blueprint 604, ink 2,707, poster 2,771, minimal 2,848 KB. (13 surf poses: 91 SVGs, 3,220 KB; leave them out, E1 removes them.)
Design (recommended):
- `tests/golden/manifest.json` (moves to `packages/engine/golden/` in E2): sorted keys, value = sha256 + byte length. Entries: 756 (pose x style x default camera) + 432 (pose x cameras front, side, back, top in stick) + 108 GLB + 108 skeleton hashes + 4 sequences' sheet pages. About 1,400 lines, about 150 KB (estimate at ~105 B per line).
- `tests/golden/skeletons.json`: all landmarks of 108 poses, rounded to 3 decimals, full values, about 150-200 KB (estimate). Separates "solver changed" from "drawing changed".
- `tests/golden/svg/<pose>.<style>.svg`: full files for 8 sentinel poses (standing, forward fold, backbend, twist, inversion, arm balance, supine, one with props) x 7 styles = 56 files, about 1,300 KB (56 x 23.8), so a human sees a diff.
- Total about 1.7 MB in git. Not all 756 full files (18 MB per full regeneration in history).
- `scripts/golden.ts` owns the matrix (single source) and `--write`; `npm run golden:update` is the only way to change goldens; the test never writes goldens. On mismatch the test writes actual files to `out/golden-actual/` (ignored) and lists keys. Test also asserts manifest key set == matrix (no missing, no orphan).
- No PNG goldens (system fonts), no physics goldens (per-machine by doctrine). CI (ubuntu) must pass the same manifest as macOS; that is the cross-platform proof (not checked yet).

## Ticket proposals
T1 (E0, S) Tag and baseline. Goal: tag `archive/pre-yoga-only` and record gate + coverage numbers in `docs/roadmap/baseline.md`. Why: restore point. Files: that doc. Steps: tag eea40ef, push tag. Proof: `git ls-remote --tags origin` lists it. Deps: none.
T2 (E0, M) Golden safety net as designed above. Files: `scripts/golden.ts`, `tests/golden/**`, `tests/golden.test.ts`, `package.json`. Steps: matrix module, writer, test, commit goldens. Proof: `npm test` green; changing `DECIMALS` in `src/render/svg.ts` to 2 makes it fail; CI green on ubuntu. Deps: T3 (locale sort) first.
T3 (E0, S) Deterministic ordering. Replace `localeCompare` in `src/render/figure.ts:135` with a code-point compare; add test with unicode keys. Proof: test. Deps: none.
T4 (E0, S) Test side effects: integration test writes to a `mkdtemp` folder removed in `afterAll` (or keeps `out/` behind an explicit script); viewer bundle built once in a vitest `globalSetup`. Files: `tests/integration/all-formats.test.ts`, `tests/viewer/html.test.ts`, `vitest.config.ts`. Proof: `rm`-free check that `git status --ignored` adds no `out/` after `npm test`, `$TMPDIR` count unchanged. Deps: none.
T5 (E0, S) Gates complete: `verify` and CI run coverage with thresholds and `editor:build`; `npm audit --omit=dev` step. Files: `package.json`, `.github/workflows/*.yml`, `vitest.config.ts`. Proof: CI run green. Deps: T9.
T6 (E1, S) Regenerate README examples after surf removal; delete `surf.*`, stale `out/` leftovers go to Trash; add a test that the gallery script's outputs match the tracked SVGs. Files: `scripts/gallery.ts`, `examples/**`. Proof: that test. Deps: E1 pose removal.
T7 (E2, S) Publish only what is needed: stop shipping `dist/editor` (build app to `apps/studio/dist` or exclude in `files`), drop `.map` or ship sources. Files: `package.json`, `editor/vite.config.ts`. Proof: `tests/library/packaging.test.ts` asserts `npm pack --dry-run --json` has no `dist/editor`. Deps: none (can be done now).
T8 (E2, M) Co-locate tests: move each `tests/x/y.test.ts` to `packages/*/src/x/y.test.ts` with `git mv`; golden and integration stay in `packages/engine/test/`; exclude `*.test.ts` from emit and coverage. Proof: same test count (711 minus removed surf) and no test file in dist. Deps: T11. Do not move twice.
T9 (E2, S) Dependency cleanup: remove `culori`; decide `--optimize`/svgo (recommend remove); upgrade zod >= 4.6.6, yaml, d3 patch. Files: `package.json`, lock, `src/render/raster.ts`, `src/cli/commands/render.ts`. Proof: gates + `npm audit --omit=dev` = 0 high. Deps: T2.
T10 (E2, M) Boundary rules: add dependency-cruiser with `npm run deps` in verify: core imports nothing; format not render; engine not editor/three/physics/cli/node:*; no cycles. Fix the three wrong edges first (move STYLE_IDS and muscle ids into model; invert physics settle). Files: `src/model/*`, `src/render/styles.ts`, `src/anatomy/muscles.ts`, `src/solve.ts`, `.dependency-cruiser.cjs`. Proof: `npm run deps` 0 violations, a planted violation fails. Deps: T2. L if done in one; split into "fix edges" (M) and "add rule" (S).
T11 (E2, L -> split per package) Workspaces: (a) root + engine with `asanakit-source` condition, (b) three + viewer + export3d, (c) physics, (d) cli + umbrella with unchanged exports, (e) apps/studio on public exports only. Proof per step: verify green, goldens unchanged, export-name test. Deps: T10.
T12 (E2, S) Stricter lint/tsc: add the config above, one rule group per ticket: (a) tsc flags (6 errors), (b) default export + TODO + exhaustiveness, (c) boolean params (11 sites), (d) function length (44 sites, split per package, L total). Proof: `npm run lint` green.
T13 (E3, S) Schema host: change `$id` to `https://asanakit.franzai.com/schema/pose-v3.json` (and sequence, sheet), generate the JSON files into the app's public folder. Proof: test that `$id` equals the served path; `curl` returns `application/json`. Deps: format v3 ticket.
T14 (E4, S each) Replace gl-matrix (own vec/quat in core), d3-path, d3-shape; vendor perfect-freehand. One ticket each. Proof: goldens unchanged byte for byte (if float order differs, golden update in the same commit with skeleton diff < 0.001). Deps: T2.
T15 (E10, S) Release hygiene: CHANGELOG, `v*` tags, publish from CI or a `release` script that requires clean tree == origin/main; same guard for `deploy` (remove `--commit-dirty=true`). Proof: script fails on a dirty tree.
T16 (E10, S) Fonts in PNG: ship one OFL font and set `loadSystemFonts: false`. Proof: PNG hash test equal on macOS and CI. Deps: T2.

## Open questions the code cannot answer
1. Keep the `--optimize` SVG flag? Recommend: drop (only svgo user, high advisories, 0.x of the product, 159 downloads/month).
2. Is any external user relying on deep exports? The `exports` map allows only `.` and `./physics`, so only those need compatibility. Recommend: keep both names, remove nothing before 1.0 except surf.
3. Buy `asanakit.dev`? Recommend: no; use `asanakit.franzai.com`, or decide on a dedicated domain before v3 freezes, because `$id` is forever.

## Contradictions with / gaps in PLAN.md
- "28 test files" = 27 test files + 1 helper.
- "culori is imported nowhere": confirmed. 13 surf poses of 121: confirmed (108 yoga).
- Target shape has no home for `viewer/`, `viewer-src/`, `export3d/`, `props/`, `standards/`, the node file loaders and the PNG rasteriser.
- "packages/library: data, nothing else" requires moving today's `src/library` loader to cli/engine.
- "Schema on a host we own": `asanakit.dev` does not exist.
- "Same pose = same bytes" is not true for PNG with text across machines (system fonts).
- E0 "golden renders in every style": full files would be 18 MB; use hashes + 56 sample files.
