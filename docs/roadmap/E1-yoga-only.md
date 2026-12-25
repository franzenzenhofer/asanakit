# E1 - Yoga only

Goal: asanakit knows one subject. No surf pose, no surf prop, no `discipline`, no surf word in code, data,
docs or the app.

What the audit counted: 13 surf poses in `poses/surf`, two surf prop types (`surfboard` and `wave`), the
required field `discipline: yoga | surf | other` in all 121 pose files and in the inline fixtures of about 14
test files, surf families in the app, and surf wording in `README.md`, `CLAUDE.md`, `package.json`,
`docs/AUTHORING.md` and `editor/public/llms.txt`.

Read `README.md` in this folder first. Restore point for everything removed here: tag `archive/pre-yoga-only`
(E0-01). Remove tracked files with `git rm`.

## E1-01 Remove the surf poses and what only exists for them
- Goal: `poses/surf` is gone and no test, script or example needs a surf pose.
- Why: yoga only.
- Files: `poses/surf/` (13 files), `examples/surf.svg`, `examples/surf.png`,
  `tests/integration/all-formats.test.ts` (the surf half, lines 25-34, 38, 43, 51-57, 99-167, 182-189 at
  eea40ef), `tests/library/integrity.test.ts` (asserts at least 120 poses and at least 13 surf),
  `tests/library/library.test.ts`, `scripts/gallery.ts` (lines 97-106), `tests/render/svg.test.ts` (block,
  strap and ground were drawn by no test), the pose counts and the surf picture in `README.md`,
  `editor/index.html` and `editor/public/llms.txt`, the surf filter in `editor/app/library/library-page.tsx`,
  and the message for a sheet step whose pose is gone (`editor/app/state/step-pose.ts` (new),
  `editor/app/state/sheet-doc.ts`, `editor/app/sheet/`, `tests/editor/missing-pose.test.ts` (new)).
- Steps: rewrite the integration test against yoga poses so GLB, viewer and keypoints coverage is not lost;
  the integrity test asserts the exact id list from a committed manifest `tests/library/pose-ids.json` (new)
  so a pose can never vanish unnoticed.
- Proof: `npx tsx src/cli/index.ts lint` reports 108 poses; `npm run verify`; goldens unchanged (they never
  covered surf).
- Depends on: E0-07. Size: M.

## E1-02 Remove the surfboard and wave props
- Goal: the prop types `surfboard` and `wave` do not exist in the schema, the 2D renderer, the 3D scene or the
  app.
- Why: yoga only. Both are surf props; `wave` was missing from the first plan.
- Files: `src/model/schema.ts` (prop union, lines 207-225), `src/render/props.ts` (`centroid`, `WAVE_STEPS`,
  `wavePoints`, `boardOutline`, the two cases in `propPoints` and in `renderProp`), `src/props/geometry.ts`
  (`BOARD_WIDTH_RATIO`, `BOARD_PLAN`, `SurfboardModel`, `surfboardModel`), `src/three/props.ts`
  (`BOARD_COLOR`, `surfboardMesh` and its imports), `src/three/scene.ts` (comment),
  `editor/app/editor/props-panel.tsx` (surfboard and wave fields, anchors, the `boolean` field kind that only
  `wave` used), `tests/props/geometry.test.ts`, `tests/render/svg.test.ts`.
- Steps: delete. No legacy: nothing reads, drops or tolerates the removed props. A document that still has
  one is rejected like any unknown prop type.
- Proof: test: a pose with a surfboard prop fails validation with an error that names the prop type; `grep
  -rniE "surfboard|BOARD_|wavePoints" src editor` returns nothing; `npm run verify`.
- Depends on: E1-01. Size: M.

## E1-03 Remove `discipline`
- Goal: no pose has a discipline; the library is filtered by family only.
- Why: with one subject the field carries no information; `other` is used by no bundled pose.
- Files: `src/model/schema.ts` (line 237 and the description of `family`), `src/cli/commands/info.ts`
  (`--discipline`), all 108 files under `poses/yoga` (drop the line, by script),
  `editor/app/library/library-page.tsx`, `editor/app/library/pose-detail.tsx`,
  `editor/app/editor/meta-panel.tsx`, `editor/app/state/library.ts`, `editor/app/state/actions.ts`,
  `editor/app/state/serialize.ts`, `editor/app/state/doc.ts`, the inline fixtures in `tests/`.
- Steps: script the YAML edit (one line per file, no reformatting); family chips in the library become always
  visible (today they appear only after a discipline is chosen). No legacy: the key leaves the schema and
  nothing drops it on the way in.
- Proof: `grep -rn "discipline" src editor poses` returns nothing; once E3-02 makes the schema strict, a
  file with `discipline: yoga` fails as an unknown key; `npm run verify`; goldens unchanged.
- Depends on: E1-02. Size: M.

## E1-04 Remove surf from every text, and keep it out
- Goal: the words are gone from docs, package metadata and the app, and a test fails if they come back.
- Why: the golden goal in `CLAUDE.md` still says "asana & surf".
- Files: `CLAUDE.md` (golden goal; `AGENTS.md` is a symlink to it), `README.md` (lines 3 and 79),
  `package.json` (description, keyword `surf`), `docs/AUTHORING.md`, `editor/public/llms.txt` (also fix
  "20-bone rig" to 21 and take pose counts from the data; moves to `editor/llms.txt`, because files in
  `public/` are copied as they are), `editor/index.html` (hardcoded "108"),
  `editor/vite-plugin-pose-count.ts` (new, writes the count into both at build time),
  `editor/app/editor/meta-panel.tsx` (families `riding`, `paddling`, `waiting`), `src/cli/index.ts`
  (description), `tests/library/yoga-only.test.ts` (new).
- Steps: new golden goal: "asanakit is the best asana visualization engine: declarative pose data in,
  deterministic 2D printouts and explorable 3D out"; the new test greps the tracked text files for
  `surf(?!ace)`, `surfboard`, `discipline` and fails on a hit outside `docs/roadmap/` (the plan and its audit) and the test itself.
- Proof: the new test; `npm run verify`.
- Depends on: E1-03. Size: S.

## E1-05 Fresh examples, generated and checked
- Goal: the README pictures show today's engine and cannot go stale again.
- Why: `examples/` was last generated at v0.5.0; 13 later commits changed rendering or poses.
- Files: `scripts/gallery.ts`, `examples/` (regenerated), `tests/library/examples.test.ts` (new), `README.md`.
- Steps: regenerate the SVG files; the test renders the gallery in memory and compares with the tracked SVGs;
  PNG files are regenerated by the script but not compared (fonts).
- Proof: the new test; README shows no missing image.
- Depends on: E1-04. Size: S.
