# E0 - Safety net

Goal: before anything is removed, moved or redrawn, there is a restore point, a byte-level record of what the
engine draws today, complete gates, and the live app no longer loses a teacher's work.

Why first: the audit found 711 green tests but not one stored render. Today a refactor can change every picture
and every test still passes. Printable sheets are visibly broken and no test noticed. And the live Studio
loses the working sheet on reload.

Read `README.md` in this folder first (rules, ticket format, path convention).

## E0-01 Tag the restore point
- Goal: the state before the yoga-only work is recoverable forever under one name.
- Why: E1 deletes 13 surf poses and two prop types; branches get deleted, tags stay.
- Files: none (git only).
- Steps: `git tag -a archive/pre-yoga-only eea40ef -m "State before yoga-only and the engine split"`; `git push origin archive/pre-yoga-only`.
- Proof: `git ls-remote --tags origin` lists `archive/pre-yoga-only`.
- Depends on: nothing. Size: S.

## E0-02 Draw order does not depend on the machine's locale
- Goal: the painter sort uses a code point comparison instead of `localeCompare`.
- Why: `src/render/figure.ts` breaks depth ties with `localeCompare`, which follows the host locale. Goldens
  must be identical on macOS and Linux.
- Files: `src/render/figure.ts`, `tests/render/svg.test.ts`.
- Steps: failing test with two bones at equal depth and ids that sort differently by locale; replace the
  comparison with `a < b ? -1 : a > b ? 1 : 0`.
- Proof: the new test; `npm run verify`.
- Depends on: nothing. Size: S.

## E0-03 Tests leave the repo untouched
- Goal: the test run writes nothing into the working tree and builds the viewer bundle once.
- Why: `tests/integration/all-formats.test.ts` writes about 13,216 KB into `out/integration`; it and
  `tests/viewer/html.test.ts` both build `dist/viewer/viewer.bundle.js` from parallel workers (possible flake).
- Files: `tests/integration/all-formats.test.ts`, `tests/viewer/html.test.ts`, `vitest.config.ts`,
  `tests/global-setup.ts` (new).
- Steps: integration output goes to a `mkdtemp` folder that `afterAll` removes; the bundle is built in a
  vitest `globalSetup`, which also points `$TMPDIR` at a folder of this run and fails the run if anything is
  left in it (other processes on the machine write to the shared temp folder at any time).
- Proof: `npm test`, then `git status --short --ignored` shows no new `out/` content; `$TMPDIR` entry count
  equal before and after.
- Depends on: nothing. Size: S.

## E0-04 One command to look at everything
- Goal: `npm run look` renders contact sheets of every yoga pose, the 7 styles and the paged sheets of the
  bundled sequences into an ignored folder.
- Why: lint proves a posture is possible, only the eye proves it is the right one. The audit had to build
  this by hand; every E5 and E6 ticket needs it as its proof step.
- Files: `scripts/look.ts` (new, what is drawn and written), `scripts/contact-sheet.ts` (new, the pure layout),
  `tests/scripts/contact-sheet.test.ts` (new), `package.json` (script `look`). `.gitignore` already covers `out/`.
- Steps: per pose: style `stick` from the pose's own camera with the left side blue and the right side red,
  plus front, side and three-quarter; 12 poses per sheet, labelled with the pose id and camera; one sheet with
  one pose in all 7 styles; the paged A4 output of each bundled sequence as PNG. Sequential, no workers.
  Optional arguments: pose ids, to render only those.
- Proof: `npm run look` writes the sheets for all 108 poses; `npm run look -- padmasana` writes one sheet.
- Depends on: nothing. Size: S.

## E0-05 The pen works at paper size
- Goal: hand-drawn styles look the same on a 45 mm sheet cell as in a 600 px render.
- Why: printable sheets are broken today in every hand-drawn style: black half-discs sit on joints, hands,
  feet and heads (`docs/roadmap/audit-2026-12-25/paged-sheet-stick-broken.png`; the ruled style `blueprint`
  is clean: `paged-sheet-blueprint-clean.png` next to it). The sheet
  lays out in millimetres (`src/render/sheet-layout.ts`) and `src/render/hand.ts` passes those small
  coordinates to `perfect-freehand`, which has thresholds in absolute units. This is the main output for a
  teacher, and the live Studio prints through this path.
- Files: `src/render/hand.ts`, `tests/render/hand.test.ts`.
- Steps: failing test first: render the same bone at width 45 and width 450 and compare the outline area
  relative to the size; then run the pen in a fixed, scale-independent space (scale up before `getStroke`,
  scale the outline back).
- Proof: the test; `npm run look` and view the paged sheets: no blobs; single-pose renders unchanged to the
  eye.
- Depends on: E0-04. Size: S.

## E0-06 Golden skeletons
- Goal: the solved landmarks of every yoga pose, as authored and mirrored, are stored and compared.
- Why: separates "the solver changed" from "the drawing changed". Needed before the math library is replaced
  (E4-01) and before the format changes (E3).
- Files: `tests/golden/skeletons.json` (new), `tests/golden/skeletons.test.ts` (new), `scripts/golden.ts` (new,
  the list of poses and the update command), `scripts/golden-skeletons.ts` (new, solve, compare and store),
  `tests/scripts/golden-skeletons.test.ts` (new), `package.json` (script `golden:update`).
- Steps: `scripts/golden.ts` owns the list of poses (all of `poses/yoga`) and writes all landmark coordinates
  rounded to 6 decimals, sorted keys; the test only compares and never writes; `npm run golden:update` is the
  only way to rewrite. The test measures the distance between stored and solved landmarks (at most 1e-6 body
  heights) and an update keeps the stored digits of landmarks within it, so the last bit of `Math.sin` on
  another machine cannot flip the file.
- Proof: `npx vitest run tests/golden`; changing one bone length in `src/core/rig.ts` makes it fail.
- Depends on: nothing. Size: S.

## E0-07 Golden renders
- Goal: every yoga pose in every style has a stored hash, and 56 full SVG files exist for human diffs.
- Why: the audit measured 108 poses x 7 styles = 756 SVGs = 17,987 KB uncompressed. Storing all of them would
  put 18 MB into git on every deliberate change. Hashes plus a readable sample keep it at about 1,700 KB
  (estimate from the audit).
- Files: `tests/golden/manifest.json` (new), `tests/golden/svg/` (new, 56 files), `tests/golden/render.test.ts`
  (new), `scripts/golden.ts` (the matrix), `scripts/golden-renders.ts` (new, compare and store),
  `scripts/golden-scene.ts` (new, a GLB as rounded text), `scripts/sequence-pages.ts` (new, shared with
  `scripts/look.ts`), `tests/scripts/golden-renders.test.ts` (new). So that a last bit cannot change a picture:
  `src/core/snap.ts` (new), `src/render/camera.ts`, `figure.ts`, `head.ts`, `props.ts`, `svg.ts`,
  `tests/render/last-bit.test.ts` (new). `.gitignore` already covers `out/golden-actual/`.
- Steps:
  1. Matrix in `scripts/golden.ts` (single source): pose x 7 styles at the pose's own camera; pose x cameras
     front, side, back, top in style `stick`; one GLB per pose; the sheet pages of the bundled sequences.
  2. Manifest value per key: sha256 and length in bytes. Sorted keys, `<pose or sequence>/<drawing>`, never a
     source path. GLB bytes hold unrounded sines and differ between processors, so the key `<pose>/scene` hashes
     the content of the GLB as text: nodes, materials and all mesh values, rounded to 5 decimals.
     The last bit of a sine used to decide paint order, the angle of a head seen end-on and rounding: view
     coordinates are now snapped to 1e-9 body heights and SVG numbers to 1e-6 before they are rounded.
  3. Full SVG files for 8 sentinel poses x 7 styles: tadasana, uttanasana, urdhva-dhanurasana,
     ardha-matsyendrasana, sirsasana, bakasana, savasana, viparita-karani.
  4. On mismatch the test writes the actual files to `out/golden-actual/` and lists the keys. The test also
     fails when the manifest has a key the matrix lacks, or the other way round.
  5. No PNG goldens (PNG text depends on system fonts until E4-13) and no physics goldens.
- Proof: `npm test` green on macOS and in CI on Linux with the same manifest; changing `DECIMALS` in
  `src/render/svg.ts` makes it fail.
- Depends on: E0-02, E0-03, E0-05, E0-06. Size: M. Look at the paged sheets with `npm run look` before the
  first goldens are committed: a golden of a broken picture protects the bug.
- Note: these goldens guard refactors. They also freeze figures that are wrong today (see E6). Every ticket
  that changes pictures on purpose runs `npm run golden:update` in the same commit and says so in the commit
  message, with the list of changed keys.

## E0-08 The gates check everything
- Goal: `npm run verify` and CI run coverage with thresholds and build the app.
- Why: thresholds exist in `vitest.config.ts` (80/80/75/80) but neither `verify` nor CI runs coverage; CI does
  not build the editor; `editor/` and `src/cli` are not measured at all.
- Files: `package.json`, `package-lock.json`, `.github/workflows/ci.yml`, `vitest.config.ts`,
  `scripts/coverage-folders.cjs` (new), `eslint.config.js`.
- Steps: `verify` and CI run `npm run coverage` (the whole suite with thresholds); `npm test` stays the plain
  run, so that a single test file can run without failing on thresholds; include `editor/app` and `src/cli`
  in the coverage `include` with their own honest thresholds (set to the measured value rounded down, raise later); CI adds `editor:build` and
  `npm audit --omit=dev --audit-level=high` as a reported step.
- Proof: a CI run on the commit is green and its log shows the coverage table.
- Depends on: E0-07. Size: S.

## E0-09 The working sheet survives a reload
- Goal: the sheet a teacher is building is saved automatically, like the pose draft.
- Why: `editor/app/state/persist.ts` saves only the pose draft; `sheet` in `editor/app/state/sheet-doc.ts` is
  an in-memory signal. A reload or an app update loses the sheet.
- Files: `editor/app/state/persist.ts`, `editor/app/state/sheet-doc.ts`, `tests/editor/persist.test.ts` (new).
- Steps: key `asanakit.sheet-draft`, same debounce and validate-then-load path as the pose draft.
  Pending edits of both drafts are flushed on `pagehide` and when the page becomes hidden (`editor/app/main.tsx`).
- Proof: test with `memoryKV`: edit a sheet, restart persistence, the sheet is equal.
- Depends on: nothing. Size: M.

## E0-10 Saving never overwrites another document
- Goal: every new pose and sheet gets a unique id; renaming keeps the id.
- Why: a blank sheet always has the id `my-sheet` and Save replaces by id, so a teacher can keep one sheet.
  Poses collide on `my-asana` and `<pose>-variation`; renaming a pose changes its id and creates a duplicate.
- Files: `editor/app/state/collection.ts`, `editor/app/state/sheet-doc.ts`, `editor/app/state/doc.ts`,
  `editor/app/library/pose-detail.tsx`, `editor/app/editor/meta-panel.tsx`, `tests/editor/state.test.ts`.
- Steps: pure `uniqueId(base, taken)`; use it for blank documents and forks; the name field no longer rewrites
  the id.
- Proof: test: two new sheets saved give two entries; rename then save gives one entry.
- Depends on: E0-09. Size: S.

## E0-11 A sheet keeps every pose it carries
- Goal: export, print, share and save of a sheet keep all inline poses, and preview and print resolve pose ids
  in the same order.
- Why: `selfContained()` in `editor/app/sheet/sheet-builder-page.tsx` replaces the inline poses with only the
  teacher's own, so a colleague's poses disappear ("unknown pose"). Preview resolves bundled poses first, the
  engine (`src/model/sheet.ts`) inline poses first.
- Files: `editor/app/state/bundle.ts` (new), `editor/app/sheet/sheet-builder-page.tsx`,
  `editor/app/state/sheet-doc.ts`, `tests/editor/bundle.test.ts` (new).
- Steps: one pure `bundleSheet(sheet, ownPoses)` that merges existing inline poses with referenced own poses;
  one resolver used by preview, print, export and save, inline first.
- Proof: test: a sheet with a foreign inline pose plus an own pose round-trips with both.
- Depends on: E0-10. Size: S.

## E0-12 Corrupt storage cannot brick the app, and there is a backup file
- Goal: unreadable stored data is set aside, not deleted, and a teacher can export and import everything.
- Why: `readList` in `editor/app/state/collection.ts` does an unvalidated `JSON.parse` at module load: one bad
  value means a white screen forever. An unreadable draft is deleted (`persist.ts`). There is no export of the
  whole collection, so a phone change loses everything.
- Files: `editor/app/state/collection.ts`, `editor/app/state/persist.ts`, `editor/app/lib/backup.ts` (new),
  `editor/app/sheet/sheet-menu.tsx`, `tests/editor/backup.test.ts` (new).
- Steps: validate every stored entry; move a bad raw value to `<key>.quarantine` and continue; "Download
  backup" and "Restore backup" (merge by id, keep both on conflict); call `navigator.storage.persist()`.
- Proof: test: a garbage value boots and the raw copy is still there; backup round-trip is lossless.
- Depends on: E0-10. Size: S.

## E0-13 Deploy only what is committed, pushed and green
- Goal: the deploy script refuses a dirty or unpushed tree and runs the gates.
- Why: `deploy` in `package.json` uses `--commit-dirty=true` and runs no gate; `registerSW.js` is loaded
  without a content hash.
- Files: `package.json`, `scripts/deploy-studio.ts` (new), `editor/vite.config.ts`,
  `tests/scripts/deploy-studio.test.ts` (new), `tests/editor/build.test.ts` (new).
- Steps: script checks `git status --porcelain` is empty and `HEAD` equals a freshly fetched `origin/main`,
  runs `npm run verify`, builds the Studio, checks the tree again, then `wrangler pages deploy dist/editor
  --project-name asanakit --branch main` (without `--branch`, a deploy from a worktree only makes a preview);
  set `injectRegister: 'inline'`.
  Then deploy E0-09 to E0-12 once with it.
- Proof: the script exits non-zero on a dirty tree; the built `index.html` references no unhashed `.js`;
  `curl -s https://asanakit.franzai.com/` contains the new asset hash.
- Depends on: E0-08 to E0-12. Size: S.
