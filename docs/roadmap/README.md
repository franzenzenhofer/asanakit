# asanakit roadmap

asanakit becomes the best asana creation software: a yoga-only visualization engine, cleanly separated from
the web app, built to be maintained for the next 30 to 40 years, and a Studio in which yoga teachers load,
change, remix and share asanas and practice sheets.

This folder is the single source of truth for the work. 352 tickets in 18 epics. One ticket is one AI
session and one commit. E0 to E10 (175 tickets) are done except E10-07, the release, which the owner has put off:
nothing is published on npm. **E13, E14 and E17 are the work of today** (E11 and E12 went into E17), E15 waits for the owner. What the owner asked for on
2027-01-01, line by line with its ticket, is in `wishes-2027-01.md`. E16 is the review of 2027-01-02 for the next 25 years
(`review-2027-01-02.md`) and its tickets; eleven of them come before the new look goes live.

Written on 2026-12-25 at commit `eea40ef` (equal to `origin/main`), from six audits of the whole repo and one
product concept. The audit reports are in `audit-2026-12-25/`, the concept in `../concept/`.

## The principles every ticket obeys
1. **The file format is the product, and there is one of it.** It is specified in writing and strict. The
   code reads exactly one format version and rejects every other one with a clear error.
   **No legacy, no legacy fallbacks** (the owner's order, 2026-12-25, again on 2027-01-01: until the iPhone app is
   launched and the owner says so; a device with work of an older format begins empty, without a message): no migration code, no compatibility
   layer, no second path for an earlier shape of anything. When something changes, the bundled files change
   in the same commit and the old shape is gone from the code.
2. **One direction of dependencies:** format, then engine, then outputs, then app. A tool enforces it.
3. **The engine core is pure TypeScript:** no DOM, no Node, no WASM, no native module, as few runtime
   dependencies as possible.
4. **Poses are data.** The 3D skeleton is the truth; 2D is a camera projection of it. No code that makes one
   view look right.
5. **One fact lives in one place** (rig, joint ranges, vocabulary, body measures, pose metadata).
6. **Same input, same bytes.** Goldens prove it for every pose.
7. **Lint proves a posture is possible. Only the eye proves it is the right one.** Every ticket that changes
   a picture ends with looking at it.
8. **Yoga only.**

## How to work a ticket
1. Read this file, the epic's introduction and the ticket. Read the files the ticket names.
2. Check that the tickets it depends on are done (`git log --grep "E3-04"`).
3. Write the failing test first. No mocks: real poses, real files, real browser storage.
4. Make the change. Stay inside the files the ticket names; if more are needed, say why in the commit.
5. Run the proof the ticket names, then the quick gate: `npm run check`. It looks at a sample of the asanas. If the ticket changes a
   picture, a pose or the engine, also `npm run sweep`, which looks at all of them and remembers what was green.
6. If pictures changed on purpose: `npm run look`, look at the sheets, `npm run golden:update`, and put the
   number of changed golden keys in the commit message. If pictures changed and the ticket did not intend
   it, the change is wrong. If a pose file changed: `npm run revisions:update`, again after a rebase.
7. Commit with the ticket id first: `E3-04 Add kind and the one format version`. One ticket, one commit.
   What a user can notice also gets a line under "Unreleased" in `CHANGELOG.md`, in the same commit.
8. A ticket that cannot be done as written: stop, write down what blocks it, and add a ticket here. Never
   bend the ticket.

Ticket format: goal in one sentence, why, the files it may touch (a path followed by "(new)" does not
exist yet), steps, the proof, what it depends on, size. Sizes: S is under an hour, M is one session, L must
be split as the ticket says.

House rules that apply everywhere: TypeScript strict; files up to about 200 lines, 450 at most; functions
up to 30 lines and 4 parameters; named exports; no boolean parameters; no TODO comments; no fallbacks; no
em dashes or en dashes in any text; light design only, no text under 16px, no `:hover` styles, no
`prefers-reduced-motion` handling in any page; sizes in KB (1 KB is 1,000 bytes). Before writing own code
for a general problem, look for a mature maintained library and record what was checked.

## Path convention
Tickets name paths as they are at commit `eea40ef`, so every ticket can be checked against the code today.
Epic E2 moves the folders. After E2, read the paths through this mapping:
- `src/core`, `src/anatomy`, `src/props`, `src/render` (without `raster.ts`), `src/standards`, `src/solve.ts`,
  `src/edit`, `src/sheet` -> `packages/engine/src/` (same folder names)
- `src/model` -> `packages/engine/src/format`
- `poses/` -> `packages/library/poses/`, and since E6-03 every pose in `yoga/<family>/` and every sheet in `sheets/` there; `src/library` -> `packages/engine/src/library`
- `src/three` -> `packages/three/src/`; `src/export3d/gltf.ts` -> `packages/three/src/gltf.ts`,
  `src/export3d/shims.ts` -> `packages/three/src/node/file-reader.ts`; `src/viewer/html.ts` ->
  `packages/three/src/html.ts`; `viewer-src` -> `packages/three/viewer-src`; `scripts/build-viewer.ts` ->
  `packages/three/scripts/build-viewer.ts`
- `src/physics` -> `packages/physics/src/`; `tests/physics/settle.test.ts` -> `packages/physics/src/settle.test.ts`
- `src/cli`, `src/render/raster.ts`, `src/model/load.ts`, `src/index.ts`, `src/physics.ts` -> `packages/cli/src/`;
  `src/cli/index.ts`, which starts the command line -> `packages/cli/src/bin.ts`
- `editor/` -> `apps/studio/` (rebuilt in E9 under `apps/studio/src/`); `tests/editor/x.test.ts` -> next to its source,
  in `apps/studio/src/` since E9-44; the scripts `editor:dev` and `editor:build` -> `studio:dev` and `studio:build`
- `tests/<folder>/x.test.ts` -> next to the source it tests, as `x.test.ts`
- `tests/golden/` -> `packages/engine/golden/` (the stored files; the two tests that compare them need the poses
  and `three`, so they stay in `tests/golden/`)
- the command `npx tsx src/cli/index.ts ...` -> `npm run dev -- ...`

## The epics
- **E0 Safety net** (`E0-safety-net.md`, 13 tickets). Restore point, a command to look at everything, the
  pen fix for printed sheets, golden skeletons and renders, complete gates, and four fixes that stop the
  live app from losing work.
- **E1 Yoga only** (`E1-yoga-only.md`, 5 tickets). 13 surf poses, the `surfboard` and `wave` props,
  `discipline` and every surf word go.
- **E2 Split the engine from the app** (`E2-split-engine-from-app.md`, 15 tickets). Workspaces with engine,
  library, three, physics, cli and the Studio; boundaries checked by a tool; editing, writing files and
  sheet operations move from the app into the engine; an explicit public API.
- **E3 Format v3** (`E3-format-v3.md`, 20 tickets). Written spec, strict schemas, one format version and
  no legacy reader, sides, names, `expect`, content hash, variations, origin trail, sheets as the one
  practice document, published schemas.
- **E4 Engine hardening** (`E4-engine-hardening.md`, 15 tickets). Own math and path code, dependency diet,
  joint ranges checked for real, complete mirroring, one definition of the body's measures, property tests,
  a CLI without logic, conventions enforced by tools, one bundled font.
- **E5 Visualization quality** (`E5-visualization-quality.md`, 22 tickets). The core: the traditional
  hand-drawn stick figure stays the default and is repaired (no gaps, a clean head, no blobs on paper);
  optional styles get a real body with trunk, hands and feet; occlusion instead of fading, props as real
  objects, 3D equal to 2D, a reduced style set, gaze and breath marks, in-between frames, and the maths
  for posing by hand.
- **E6 Pose library quality** (`E6-pose-library-quality.md`, 20 tickets). References, a reviewer that
  looks, the 29 wrong and 33 minor poses fixed, right side first, variations instead of copies, the Primary
  Series complete, old drawings kept by hash, Sanskrit-aware search.
- **E7 Sheets engine** (`E7-sheets-engine.md`, 11 tickets). Pagination that holds, the teacher's words
  printed, one scale per sheet, one layout system, fit to pages, insert, swap, compare, pins, PDF.
- **E8 Studio concept** (`E8-studio-concept.md`, delivered). The decisions of the concept and the map from
  what the app needs (R1 to R30) to engine tickets.
- **E9 Studio rebuild** (`E9-studio-rebuild.md`, 47 tickets). The app of the concept in the design of
  `docs/design/`, on public package exports only.
- **E10 Release 1.0** (`E10-release-1-0.md`, 7 tickets). Generated docs, authoring guide, changelog, release
  script, the format promise, publish and deploy.
- **E11 Save, sheets and your own copies** (`E11-save-and-sheets.md`, 12 tickets). Save always means save to a sheet; drafts;
  "Your copy of Ashtanga Primary"; whose it is, always visible.
- **E12 Start, look and settings** (`E12-look-start-settings.md`, 13 tickets). Start screen, logo, settings icon, the new look,
  all drawing options in one place.
- **E13 Figures and muscles that are right** (`E13-figures-and-muscles.md`, 22 tickets). Measured against an open body model;
  179 faults of the drawing.
- **E14 The whole library** (`E14-library.md`, 30 tickets). 128 asanas, all of Light on Yoga, 15 series and more, by a fixed process.
- **E15 The iPhone app** (`E15-iphone-app.md`, 3 tickets). Waits for the owner.
- **E16 Maintenance for the next 25 years** (`E16-maintenance.md`, 27 tickets). What the launch freezes, a quick gate and a sweep by
  asana, one address, the backup as the one bridge, tools and notices. Each ticket says whether it is due before the new look goes
  live, before the iPhone app, or after.
- **E17 The new Studio** (`E17-the-new-studio.md`, 70 tickets). The whole Studio in the new design with its better flow, and nothing left of the
  old one. Look, Save and flow go live together, once. It took over the open tickets of E11 and E12.

Sizes over the tickets of E0 to E10: 60 small, 103 medium, 9 large (each large one says how to split).

## Order
The engine comes first, the app last. Inside that:
1. **E0** in ticket order. E0-09 to E0-13 (the app fixes) touch only `editor/` and can run beside the rest.
2. **E1** in ticket order.
3. **E2** in ticket order. E2-06 to E2-09 touch different folders and can run in parallel after E2-05;
   E2-11 to E2-13 likewise.
4. Then three tracks that touch different folders and can run side by side:
   - **Format:** E3 in ticket order (E3-19 and E3-20 before E3-17).
   - **Engine:** E4. Start with E4-04 and E4-08; E4-01 waits for E3-08; E4-07 for E3-10; E4-14 for E5-11.
   - **Pictures:** E5-22 first, then E5 parts 1 to 3 and E7-01. Part 4 props; part 6 (posing) after E2-11.
5. **E6** after E3-17 and E5 parts 1 and 2 (poses are judged on the new body). E6-01 and E6-02 can start at
   any time. E6-18 must land before the first fixed pose reaches users.
6. **E7** after E3-14 and E5-03.
7. **E9** after E2, E3 and the engine tickets each E9 ticket names.
8. **E10** last.

And since 2027-01-01 three tracks side by side, which touch different folders:
- **App:** E17 in ticket order. What was open in E11 and E12 is in it.
- **Engine:** E13. The measures of the body (E13-04, E13-19) change every figure, so they come before the last look (E13-11), and no batch of
  asanas is made while they are under way.
- **Library:** E14-01 to E14-03, then the batches in order, and each series as soon as its asanas are there.

And since 2027-01-02, **E16** in ticket order. E16-01 to E16-11 come before E17-36, E16-12 to E16-24 before E15. E13-04 and E13-19
change the rig, which is part of the format, so E15 does not start while one of them is open. Each ticket of E16 names the running
work it touches and when it can be done without a conflict.

Between tracks the only shared files are `src/model/schema.ts`, the files under `poses/` and
`src/render/figure.ts`: two tickets that both name one of them never run at the same time.

## Baseline (measured 2026-12-25 at `eea40ef`)
- Gates: typecheck, lint, build and the app build pass; 711 of 711 tests pass in 27 test files.
- Coverage of `src` without `src/cli` and index files: 94.62 % of statements (3,045 of 3,218), 89.03 % of
  branches (690 of 775). `editor/` and `src/cli` are not measured.
- Code: 62 TypeScript files in `src`, 49 in `editor`, about 10,100 lines together.
- Data: 121 poses (108 yoga, 13 surf), 4 sequences. Pose lint: 0 errors, 17 neck warnings.
- Visual review of the 108 yoga poses: 46 OK, 33 minor, 29 wrong (`audit-2026-12-25/F-visual-review.md`).
- Stored golden renders: none.
- npm: `@franzenzenhofer/asanakit` latest is 0.5.0; `package.json` says 0.6.0. No git tags, no changelog.
- Hosts: `asanakit.franzai.com` answers 200. `asanakit.dev`, used in the schema `$id`, does not resolve.

## Decisions taken while planning
These were open questions of the audits. Each is decided here so that no ticket has to ask.
- The owner's decision of 2026-12-25: the default figure is the traditional asana stick figure, slightly
  hand-drawn (today's `stick` style: fine pen line, open oval head, left side grey). It is repaired, never
  redesigned. Other figure styles are options the teacher picks in the Studio's settings.
- The Studio's look is the design in `docs/design/`.
- Schema host: `https://asanakit.franzai.com/schema/`, not `asanakit.dev`.
- Unknown keys in a document are errors; keys starting with `x-` are kept untouched.
- The owner's order of 2026-12-25: no legacy, no legacy fallbacks. Format 2 is not read once format 3
  exists; surf content is removed, not tolerated; the new Studio does not take over the old app's storage
  or links; old export names of the npm package are not kept; a removed style id is an error.
- Bone directions turn with the figure's root rotation and are named `aim` in v3.
- `physics` leaves the format; settling stays as an option of `packages/physics`.
- Annotations anchor to landmarks only.
- A sequence is a sheet. `kind` is `pose`, `sheet` or `collection`.
- Variations are one level deep. A sheet pins its poses by content hash.
- Asymmetric poses are authored on the right side and say `shows: right`.
- Names: `name`, `sanskrit`, `translation`, `aliases`. `drishti` is a closed list, `family` an open string.
- References: Pattabhi Jois, Yoga Mala, for the Ashtanga forms; Iyengar, Light on Yoga, for the rest.
- The bundled library ships no health cautions.
- Goldens are hashes for everything plus 56 full SVG files, not 756 full files.
- The published package name `@franzenzenhofer/asanakit` stays; its exports are the new public API.
- Tests move next to their source during the workspace move.
- The Studio keeps its Pages project and origin.
- PDF writing is its own package; the engine does not depend on a PDF library.
- The data-loss fixes of the live app happen now (E0), not with the rebuild.

## What changed against the first plan
- E0 grew: a look command, the pen fix (printed sheets are visibly broken today) and four app fixes.
- E1 also removes the `wave` prop, which the first plan missed.
- E3 gained strict schemas, sides, `expect` relations, bundles, and "a sequence is a sheet".
- E5 starts with correctness bugs and gained the maths for posing by hand, which the Studio needs.
- E6 is larger than "review and fix": relations first, then fixes, then missing postures.
- A seventh package, `packages/pdf`, appears in E7-10.

## Not checked
- The lists of missing postures in E6-16 and E6-17 and the pose verdicts are from the reviewing agents'
  knowledge, not from the books. E6-02 verifies them.
- Whether PNG bytes really differ between macOS and Linux today (the flag that makes it possible is set).
- The live Studio was not opened in a browser; its defects are read from the code.
- No yoga teacher has seen the concept.
