# E16 - Maintenance for the next 25 years

Status: open. The owner's order of 2027-01-02: review the project as the one who has to keep it for 25 years, decide, and write a ticket for
everything that has to be fixed. The review with its reasons and measurements is `review-2027-01-02.md`. Where this epic and the review
differ, the review is the reason and this epic is the work.

The tickets stand in the order in which they should be done. Each says when it is due:

- **Before the new look goes live**: before E17-36. E16-01 to E16-11.
- **Before the iPhone app**: before E15-01 is decided and built. E16-12 to E16-24. E16-12 has a date of its own, 2027-04-30.
- **After**: E16-25 and E16-26.

Each also says which running work it touches. On 2027-01-02 that is: the new look (`wt-look-2027`, E12), Save (`wt-save-screens`, E11),
the body and the muscles (`wt-hips-2027`, E13), the speed of the drawing (`wt-drawing-2027-b`), and the batches of asanas (E14).

Two tickets of other epics change their place by this review:

- **E13-04 and E13-19** change the rig, which is part of the format. They must be done before E15, and no ticket of E15 starts while one
  of them is open.
- **E13-12** (the credit for the open body model) waits behind the last muscle ticket. The measured muscles are live already, so it is
  due now. E16-20 does it together with the other notices.

### E16-00 The review for the next 25 years and its tickets
- Goal: the decisions, the findings with their evidence, and this list.
- Files: `docs/roadmap/review-2027-01-02.md`, this file, `docs/roadmap/README.md`.
- Proof: `npx vitest run tests/roadmap.test.ts tests/claude-md.test.ts tests/docs.test.ts`.
- Depends on: nothing. Size: L. Done on 2027-01-02.

## Before the new look goes live

### E16-01 Where the picture tests spend their time
- Goal: for the ten slowest files of `tests/render`, a table says how much of the time is drawing, how much is reading the printed
  paths, and how much is the check itself.
- Why: 81 % of all test time is this folder (6,687 of 8,217 s). One view of `in-front.test.ts` takes 59.5 s alone on one core, and the
  pictures it draws take about 10 s. The rest is an estimate, and E16-02 to E16-04 are built on it.
- Files: `docs/roadmap/research-2027-01/test-time.md` (new), `scripts/test-time.ts` (new).
- Steps: run each of the ten files alone, one core, with the profiler of Node (`--cpu-prof`); sum the time by the three kinds; write the
  table with the command that made it. Name for each file whether a shared picture, a faster helper or fewer places to ask is the repair.
  Change no test.
- Proof: the table repeats within 10 % in a second run. The ten files are together more than 80 % of the folder.
- Depends on: nothing. Size: M.
- When: before the new look goes live. Touches: nothing that is running; `wt-drawing-2027-b` measures the drawing itself and can use the table.

### E16-02 A quick gate for every commit, and the sweep as a command of its own
- Goal: `npm run check` says in under five minutes whether a commit is sound, and no test fails any more because the clock ran out.
- Why: in the full run at `ca6ac641` two files failed by their time limit alone (`in-front.test.ts:95` after 300 s, `last-bit.test.ts:32`
  after 120 s). Nobody runs 36 minutes before every commit, so faults reach `main`.
- Files: `vitest.config.ts`, `package.json`, `tests/render/`, `tests/sample.ts` (new), `CLAUDE.md`, `docs/roadmap/README.md`.
- Steps: every expensive walk over the whole library in `tests/render` and `tests/pdf` gets the list of its asanas from one place. In the
  project `repo` that list is a fixed sample: the eight of the golden sample, every asana on a list of known cases, and twelve more that
  are hard (bound, folded, inverted). The sweep runs the same files over all asanas, without coverage. `npm run check` is typecheck, lint,
  deps and `vitest run`. `npm run sweep` is the sweep. `npm run verify` is all of it, with the tests
  run once and with coverage, and then the builds. A time limit in the
  sweep counts for one asana, not for all.
- The sheets go the same way: `sheetsFor` in `tests/sample.ts` gives two of them to the quick gate and all to the sweep. A sheet is known with
  the asanas it shows, so a changed asana computes its sheets again.
- The commands of the command line run in the process of their test (`packages/cli/tests/in-process.ts`). `tests/cli` still starts the real
  one, for what only a start can show: a closed pipe, a missing package, the viewer.
- Nine cheap walks keep all asanas in the quick gate: `floor-line`, `font`, `gaps`, `limbs-at-head`, `line-crumbs`, `paint-order`,
  `straight-limbs`, `teaching` and `text`. Together they took 150 of the 7,485 s of the folder in the full run, 2 %.
- The sweep is a script, `scripts/sweep.ts`, that starts Vitest by its API, and not a second project in `vitest.config.ts`. With such a
  project the quick gate would have to name its projects with `--project`, and then the coverage map is empty.
- Docs that this makes untrue, changed in the same commit: step 5 of "How to work a ticket" in `docs/roadmap/README.md` (`npm run verify`
  for every ticket) and the block "Run and check" in `CLAUDE.md`. A ticket that changes a picture or the engine still runs the sweep.
- Proof: `npm run check` under five minutes on this machine with four workers, measured and written into `CLAUDE.md`. A planted fault
  in the drawing of an asana outside the sample is found by the sweep and named by its id. Coverage floors hold without the sweep, or
  the ticket says which file lost its cover and adds a test beside the source.
- Depends on: E16-01. Size: L (split: the one list of asanas, then the two projects and the commands).
- When: before the new look goes live. Touches: `wt-hips-2027` and `wt-drawing-2027-b`, which both change files in `tests/render`. Do it
  after the hips are on `main`.

### E16-03 The sweep works by asana and remembers
- Goal: a new asana costs the checks of one asana, and a run that was green is not computed twice.
- Why: every check is "for every asana, for several cameras and styles", so the cost is asanas times checks. At 400 asanas the sweep
  would take about twice as long as the whole run today. A new asana cannot change the result of another one.
- Files: `tests/render/`, `tests/sweep/` (new), `scripts/sweep.ts` (new), `.gitignore`.
- Steps: one picture of (asana, camera, style, options) is drawn and read once for all checks of a run, as E16-01 showed to be worth it.
  The result of (check, asana) is stored in a folder outside git under a key with everything that can change it: the asana, the check and
  its helpers, the source, fonts and settings of every package, the lock file, what npm installed (Vitest among it), and the version of
  Node. No shortcut in the key: a stale green is worse than a slow run. An empty or broken store knows nothing, so everything runs. `npm run sweep -- --all` ignores the store. The run prints how many results were taken from the store.
- Proof: after a full sweep, a sweep with one new asana computes only its rows (counted). A change of one character in any file of the
  engine computes everything. A planted fault is found with a full store. The default figure still draws in about 1 ms (a number in
  the output, compared with the 1.0 ms of the review).
- Depends on: E16-02. Size: L (split: shared pictures, then the store).
- When: before the new look goes live. Touches: the batches of E14, which are what gets cheaper.

### E16-04 GitHub runs in parallel jobs, and the sweep in parts
- Goal: a push gets its answer in under 15 minutes, and a red run names a real fault.
- Why: of the last 29 finished runs 12 were red, and a run grew from about 15 to about 50 minutes over these runs. The four red runs that
  were opened failed in `npm run coverage` (2) and `npm run test:browser` (2); why was not read.
- Files: `.github/workflows/ci.yml`, `apps/studio/CLAUDE.md`.
- Steps: first read the logs of the last ten red runs and write the cause of each into this ticket: a real fault, a time limit, or a
  flaky test in the browser. Known already: run 53248354226 (5f1ffd18) was red by the 60 seconds of Vitest 3 alone, repaired with
  Vitest 5. Repair or file each flaky one. Then: jobs side by side for `check`, for the browser tests and for the
  builds; the sweep as a matrix of eight parts by asana; the store of E16-03 kept between runs with the cache of GitHub. The workflow
  also runs for a pull request, as it does now.
- `npm run deploy` trusts the green run of a commit (`scripts/green-run.ts`), so a run may be green only when the sweep covered every asana
  for exactly that state. Each part writes down the keys of its green results. A last job, which always runs, works out every key again
  and is red if one is missing: a part that was cancelled, skipped or lost cannot be green.
- A run of `main` takes nothing from the store of a pull request unless the whole key is the same.
- Proof: ten runs in a row are green without a repeat. The longest job is under 15 minutes. A part of the sweep names the asana of a
  planted fault. With one part left out the run is red.
- Depends on: E16-03. Size: M.
- When: before the new look goes live. Touches: every branch, once it is rebased.

- The ten red runs before 2027-01-02, read from their logs. None was red by a time limit of a test:

  | Run | Commit | Red in | Cause | Repaired in |
  |---|---|---|---|---|
  | 53278307319 | cc068a52 | tests | Vitest 3 gave up after 60 s, 9,943 of 9,943 tests passed | Vitest 5: worker and runner wait for each other without a limit |
  | 53248354226 | 5f1ffd18 | tests | Vitest 3 gave up after 60 s, every test passed | Vitest 5 |
  | 53208282508 | 5ad95bf5 | browser | a second asana came whose name begins like the one a test looks for, and a test that asked too early | 4667ac96 |
  | 53194693333 | bc0fbee4 | tests | Vitest 3 gave up after 60 s, every test passed | Vitest 5 |
  | 53128057749 | 4f7ef147 | browser | flaky: a test asked the page before it was there | 06ac0522 |
  | 53122597681 | 6a0c4dff | tests | a real fault: one picture differed on Linux by the last bit of a number | 4f7ef147 |
  | 52054428908 | 9d62210e | tests | a real fault: a link with something behind it was taken on Linux | 25077ef3 |
  | 52032893466 | a60e6835 | browser | two tests: a text that was not kept, a real fault, and a page read before it was whole | the first in a19d00b1; the second was not traced |
  | 51999935374 | 26b504b6 | browser | flaky: the address was read before going back was done | a0d8861f |
  | 51993728257 | 08af94fa | browser | flaky: notice and paper were measured in two moments | 26b504b6 |
  | 51976155375 | ff75c435 | browser | flaky: the focus was read before it was set | f88c3a62 |

- Coverage with Vitest 5, measured with the same 9,991 green tests on both versions. Vitest 3 counted a function that no test calls as one
  branch, and as covered. Vitest 5 counts the branches in it, and as missed. Statements and functions are counted in another way too, and
  every floor for them holds. No floor was changed.

  | Floor for branches | Vitest 3.2.7 | Vitest 5.1.2 | What it was |
  |---|---|---|---|
  | engine 93 | 97.8 % | 96.4 % | counted in another way, the floor holds |
  | pdf 97 | 98.4 % | 97.8 % | counted in another way, the floor holds |
  | physics 100 | 100 % | 100 % | the same |
  | three 92 | 95.9 % | 93.4 % | counted in another way, the floor holds |
  | studio 100 | 100 % | 98.7 % | tests were missing, and are there now: 100 %. `go-back.ts` and `choose-style.ts` need a page and its storage and left the measure. In the browser `settings.browser.test.ts` has both ways of Back, with and without a page behind it, and "Drawn as" in `asana-view.browser.test.ts` chooses the style |
  | cli 92 | 93.7 % | 85.0 % | tests were missing, because those of the command line start another process, where nobody counts. Now 93.3 % |

### E16-05 A deploy trusts the green run of its commit
- Goal: `npm run deploy` builds and uploads a commit whose run on GitHub is green, and runs no gate a second time.
- Why: `scripts/deploy-studio.ts:40` runs `npm run verify`, which is the same 36 minutes that GitHub has just spent on the same commit.
- Files: `scripts/deploy-studio.ts`, `scripts/pushed-commit.ts`, `tests/scripts/deploy-studio.test.ts`, `CLAUDE.md`.
- Steps: ask GitHub for the run of `HEAD` with `gh`; refuse with one sentence when there is none, when it is still running or when it is
  red. Keep the rules of today: a clean tree, equal to `origin/main`, the build made fresh, `HEAD` unmoved. `npm run deploy -- --verify`
  runs the gates here for the day on which GitHub cannot be reached.
- Docs that this makes untrue, changed in the same commit: "runs `verify` itself" in `CLAUDE.md`.
- Proof: the test with a repository of its own: green run, red run, no run, a run for another commit. A deploy on this machine takes under
  two minutes.
- Depends on: E16-04. Size: M.
- When: before the new look goes live. Touches: nothing that is running.

### E16-06 Stored pictures and versions, one file for each asana
- Goal: a branch that adds asanas and a branch that changes the drawing no longer meet in one file.
- Why: `packages/engine/golden/manifest.json` (260 KB), `skeletons.json` (372 KB) and `packages/library/revisions/index.json` are each
  written as one piece. A new line beside a changed line is a conflict, so the library and the engine conflict in every rebase.
- Files: `scripts/golden.ts`, `scripts/golden-renders.ts`, `scripts/golden-skeletons.ts`, `scripts/revisions.ts`,
  `packages/engine/golden/`, `packages/library/revisions/`, `packages/library/src/revisions.ts`, `apps/studio/vite-plugin-library.ts`,
  `tests/golden/`, `CLAUDE.md`, `docs/roadmap/README.md`.
- Steps: `golden/hashes/<id>.json` and `golden/skeletons/<id>.json` for each asana, sheets in files of their own; the versions of an
  asana in `revisions/<id>.json`. `npm run golden:update -- <id>` writes one asana, without an id all. A command
  `npm run generated:after-merge` takes the side of `main` for every generated file and runs the writers in their order.
- Docs that this makes untrue, changed in the same commit: the paragraph "After a rebase do not merge these files" in `CLAUDE.md`, and the
  sentence in `docs/roadmap/README.md` that names three files as the only ones that tracks share.
- Proof: a trial with two branches from one commit, one with a new asana and one with a changed line width: the merge has no conflict
  in `packages/engine/golden` or `packages/library/revisions`. The golden tests pass with no picture changed.
- Depends on: nothing. Size: L (split: goldens, then revisions).
- When: before the new look goes live. Touches: every running branch. Do it in one quiet hour, right after the hips are on `main`, and
  tell every track to run `generated:after-merge` once.

### E16-07 One address
- Goal: the Studio answers at one address, and every other address leads there and serves nothing.
- Why: `asanakit.franzai.com` and `asanakit.lalo.li` both serve the app. A browser keeps the work of a teacher apart for each, so a
  teacher who uses both has two sets of work. Schema ids, share links and all stored work hang on the address for as long as the app lives.
- Files: `apps/studio/public/_headers`, `apps/studio/public/_redirects` (new), `apps/studio/src/index.html`, `apps/studio/public/`,
  `packages/engine/src/format/json-schema.ts`, `docs/spec/format-v4.md`, `README.md`, `apps/studio/README.md`, `apps/studio/package.json`,
  `scripts/deploy-studio.ts`, `apps/studio/tests/build.test.ts`.
- Steps: first the owner names the address; the advice of the review is a domain that belongs to asanakit alone. Then one constant
  has it, and a test finds no other address of the app in code, spec or docs. The other addresses answer with a permanent redirect for
  every path. If the name changes, the schemas, the spec and the links change in the same commit: nothing is published yet.
  `Strict-Transport-Security` comes with this decision and not before, because a browser remembers it for a year.
- Proof: a request to each old address gets a redirect for `/`, for a schema and for a link with data behind the `#`. The build test knows
  one address. No sentence in the docs names a second one.
- Depends on: the owner's word for the name. Size: M.
- When: before the new look goes live. Touches: `wt-look-2027` and `wt-save-screens`, in `index.html` and the tests of links.

### E16-08 A content security policy
- Goal: a picture or a text from a stranger's file can never run as a script, also after a mistake of ours.
- Why: the Studio puts SVG into the page as markup (`apps/studio/src/ui/figure.tsx:63`, `ui/paper-desk.tsx:47`), and it can come from a
  link or a file. Today one function stands between that and the stored work of a teacher (`packages/engine/src/render/svg.ts:72`). The
  live site sends no policy.
- Files: `apps/studio/public/_headers`, `apps/studio/tests/build.test.ts`, a browser test under `apps/studio/src/screens/receive/`.
- Steps: `Content-Security-Policy` with scripts, styles, fonts, workers and connections from the site itself only, no inline script,
  `frame-ancestors 'none'`, `base-uri 'none'`, `object-src 'none'`; `Strict-Transport-Security` on the one address, with E16-07;
  `Permissions-Policy` that gives nothing. Find out first what the app needs that the policy would stop: styles set by code, the 3D
  viewer, the workers, the pictures made for a download.
- Proof: a browser test serves the built site with the headers and walks a sheet, an asana, 3D, print, PDF, share and import with no
  report of the policy. A second test plants markup with a script where the engine would have escaped it, and the script does not run.
- Depends on: E16-07 for the header that names the address; the rest not. Size: M.
- When: before the new look goes live. Touches: `wt-look-2027` only if it sets styles by code.

### E16-09 The spec has the hips of the solver
- Goal: on the branch of the hips, every number of the body in `docs/spec/format-v4.md` is the number of the code, and a test holds each.
- Why: read at `d96420d1` of `wt-hips-2027`: `rig.ts` has the hip joints at 0.0615, section 3 of the spec and the example of 4.3 still have
  0.085; `core/body.ts` has the trunk at the hips 0.1035 wide, the table of section 8 still has 0.115. No test compares the table of
  section 8 with the code.
- Files: `docs/spec/format-v4.md`, `tests/format/spec-coverage.test.ts`, on `wt-hips-2027` before it comes to `main`.
- Steps: first run `npx vitest run tests/format/spec-coverage.test.ts` there: the review read the files and did not run it. Correct the
  table of section 3 and compute the example of 4.3 again. Add a test that reads every number of the table of section 8 and compares it
  with `core/body.ts`. Correct that table.
- Proof: the two tests fail before and pass after. The examples of sections 4.1 to 4.3 are computed by a test, not typed.
- Depends on: nothing. Size: S.
- When: before the new look goes live, and before the hips are merged. Touches: `wt-hips-2027`, whose agent does it or takes it over.

### E16-10 A tab on an iPhone hears of the backup in time
- Goal: no teacher loses work because a browser deleted it before the first reminder came.
- Why: in a tab of Safari the storage of a site can go after seven days without a tap (`apps/studio/src/store/first-object.ts:4`). The
  reminder for a backup comes after 10 changed objects or 30 days (`store/backup-age.ts:20`).
- Files: `apps/studio/src/store/backup-age.ts`, `store/persist.ts`, `store/first-object.ts`, `apps/studio/src/screens/home/` (on the
  branch of the look), `screens/settings/`, `docs/concept/studio.md`.
- Steps: first find out on a real iPhone, in a tab and on the home screen, what `navigator.storage.persisted()` answers and whether a
  sheet is still there after eight days; write the result into this ticket. Then: where the storage is not persistent and the page is a
  tab on an iPhone, a backup is due with the first own object and again after five days. Settings says in one line whether the browser
  has promised to keep the work. The words are quiet: one line and one button, no dialog.
- Proof: tests of `backupState` for the three cases (persistent, a tab on an iPhone, everything else). A browser test with the clock
  moved on by five days.
- Depends on: nothing. Size: M.
- When: before the new look goes live, because the new look asks teachers to save. Touches: `wt-look-2027` (Home) and `wt-save-screens` (drafts count as work).

### E16-11 The rule for ids, and no new id breaks it
- Goal: one written rule says how the id of a bundled asana is spelled and numbered, and a test holds every new id to it.
- Why: an id is for ever, and today three spellings and three ways of numbering stand side by side: `ashtanga-namaskara` beside
  `sirsasana`, `camatkarasana` beside `chaturanga-dandasana`, `virabhadrasana-a` beside `salamba-sirsasana-ii` beside
  `sirsasana-head-lifted`, `salabhasana` beside `salabhasana-a`. E14 adds eight ids with every batch.
- Files: `docs/library/README.md`, `docs/library/new-asana.md`, `tests/library/names-and-tags.test.ts`, `docs/library/to-make.json`.
- Steps: first look up how Light on Yoga and Yoga Mala spell twenty of the names in Latin letters; the review did not have the books.
  The advice of the review, to be confirmed by that: the letters of Light on Yoga without marks (`ch`, `s`, `dwi`), for an asana that
  is not in the book the same letters; `-a`, `-b` for the forms that Ashtanga letters, `-i`, `-ii` for the forms the book numbers; no
  bare id beside a numbered one; a word after the name only where no book has a number. The test knows the ids of today that break the
  rule as a list that may only get shorter. The ids of `to-make.json` are corrected now, before they are made.
- Proof: the test fails for a new id with `sh` for a sibilant, and for a bare id beside a numbered one.
- Depends on: nothing. Size: S.
- When: before the new look goes live, because every batch of E14 adds ids. Touches: the batches of E14.

## Before the iPhone app

### E16-12 Node 24, and the actions of today
- Goal: the tests run on a Node that is cared for, before 2027-04-30.
- Why: GitHub tests on Node 22.13.0, the least that `engines` allows. Node 22 ends on 2027-04-30, Node 24 on 2028-04-30. The two
  actions of the workflow are of the time of Node 20, which GitHub has removed from its runners.
- Files: `.github/workflows/ci.yml`, every `package.json` (`engines`), `README.md`, `tests/scripts/` (the test that compares the two).
- Steps: first read the pages of `actions/checkout` and `actions/setup-node` for their current version; the review did not. Raise
  `engines` to the first Node 24 that has long-term care, and the workflow with it. Run the golden tests: a picture that changes with
  the Node version is a fault to find, not a golden to write again.
- Proof: a green run on Node 24 with no golden changed. The rule "the least version is the oldest one that is still cared for" stands
  in `CLAUDE.md`.
- Depends on: nothing. Size: S.
- When: before the iPhone app, and before 2027-04-30. Touches: nothing that is running.

### E16-13 The ids by the rule
- Goal: every bundled id follows the rule of E16-11, and the list of exceptions in its test is empty.
- Why: after the launch an id cannot change without a migration of every sheet that names it.
- Files: `packages/library/poses/`, `packages/library/revisions/`, `packages/engine/golden/`, `docs/library/`, `tests/`, `examples/`.
- Steps: rename file, id and every place that names it, one family for each commit if it is too much for one. The old id becomes an
  alias only where people search for that spelling; no code reads an old id. `npm run revisions:update`, `golden:update`, `gallery`.
  Decide two things that the test of E16-11 cannot see. `sirsasana` is form I of `salamba-sirsasana-ii` and `salamba-sirsasana-iii` under
  another name: one name for all three, or a reason why not. And the index of Light on Yoga joins words that our ids divide: Urdhva
  Prasarita Ekapadasana (`urdhva-prasarita-eka-padasana`), Laghuvajrasana (`laghu-vajrasana`), Trianga Mukhaikapada Paschimottanasana
  (`triang-mukha-eka-pada-paschimottanasana`). Look into the printed book first: the index is a reader's and has typing errors. Change the
  `sanskrit` line together with the id, because the test makes one from the other.
- Proof: the test of E16-11 without exceptions; the sheets of the library draw the same pictures as before (goldens differ in their
  keys only).
- Depends on: E16-11, E16-06. Size: L (split by family).
- When: before the iPhone app. Touches: the batches of E14 and every list of known cases in `tests/render`. Do it between two batches.

### E16-14 The measures of the body that claims read are format
- Goal: the spec says once which numbers of the body a file depends on, and that a change of one of them is a change of the format.
- Why: section 3 of the spec calls the thickness of a limb "free to change". Section 8 gives the same numbers and decides with them
  whether a `contact` holds. So a changed radius can make a valid file invalid without a new version.
- Files: `docs/spec/format-v4.md`, `docs/spec/PROMISE.md`, `packages/engine/CLAUDE.md`, `tests/format/spec-coverage.test.ts`.
- Steps: section 3 names the table of section 8 as fixed by the format, and keeps "free to change" for what no claim reads: lines,
  colours, the outline between the shapes, muscles. The test of E16-09 holds the table. `packages/engine/CLAUDE.md` says under "One fact,
  one place" that `core/body.ts` is format where section 8 names it.
- Proof: the spec test fails when a radius of `core/body.ts` changes without the spec.
- Depends on: E16-09. Size: S.
- When: before the iPhone app. Touches: E13-19 (hands and feet) and `wt-hips-2027`, which change these numbers.

### E16-15 Limbs and trunk as thick as those of people
- Goal: every number of `core/body.ts` that a claim reads has a source, or is changed to the one the source gives.
- Why: the file says of them "chosen by eye and not measured" (`core/body.ts:34`, `:76`, `:102`, `:156`). E13-04 found the hips a quarter
  too wide once they were measured. These numbers are frozen at the launch (E16-14).
- Files: `packages/engine/src/core/body.ts`, `docs/spec/format-v4.md`, `docs/library/references.md`, the asanas whose claims change.
- Steps: take girths and breadths from ANSUR II, as E13-04 did for the hips, and compare. Decide for each number: keep with the source
  named, or change. Do it together with E13-19, so that all figures are looked at once and not twice.
- Proof: a table of ours against people in `docs/roadmap/research-2027-01/`; every asana passes lint; the pose-reviewer on those whose
  contact changed.
- Depends on: E16-14, E13-04. Size: L (split: measure and decide, then change and repair).
- When: before the iPhone app. Touches: E13-19, and every picture of a body style.

### E16-16 What the launch freezes, on one page
- Goal: one page lists everything that must stay readable from the launch on, with the test that holds each, so that E15-03 can begin
  from a list and not from a search.
- Why: E15-03 says "saved work survives every update" and names the stores. A teacher's work is also in backups, in files and in links
  that were sent, and a tab with older code may still be open when a new version comes.
- Files: `docs/spec/frozen.md` (new), `docs/roadmap/E15-iphone-app.md`, `docs/spec/PROMISE.md`.
- Steps: the table of decision 1 of the review, with a line for each thing: where it is defined, what reads it, which test would notice
  a change. For the stores: what a tab with older code does when a newer one has changed the database, found out by a browser test. For
  E15-03: the steps it needs in order (a reader for every earlier version of the format, of the backup, of the link, of the stores).
- Proof: every line names a test that exists. A browser test shows what an older tab does, and the page says it.
- Depends on: E16-07, E16-13, E16-14. Size: M.
- When: before the iPhone app. Touches: nothing that is running.

### E16-17 The schemas are published by the launch, not by a release
- Goal: on the day the owner ends the time without promises, the deploy writes the schemas into the list of published ones, and from
  then on a test refuses every change of them.
- Why: `docs/spec/published-schemas.json` is `{}`. It was to be written by the release to npm, which will not happen, so the promise of
  the format would never begin.
- Files: `scripts/published-schemas.ts`, `scripts/deploy-studio.ts`, `docs/spec/PROMISE.md`, `packages/engine/CLAUDE.md`.
- Steps: a command of its own, `npm run schema:publish`, that only the owner's word starts; it writes the hashes, and the deploy refuses
  when a published schema differs. The words "release" in `PROMISE.md` and `packages/engine/CLAUDE.md` become what is true.
- Proof: after the command, a change of any schema fails a test that names the command for a new version of the format.
- Depends on: E16-16, E16-18. Size: S.
- When: before the iPhone app. Touches: nothing that is running.

### E16-18 No release on npm: what only a release needs goes
- Goal: nothing in the repository prepares, tests or describes a release to npm, and the docs say how to use asanakit from source.
- Why: the owner decided that there is no release. `README.md:28` tells people to install a package whose last version on npm is older
  than the rebuild. `docs/spec/PROMISE.md` sends a teacher to `npx ...@0.5.0`. `tests/scripts/release.test.ts` costs 43 s in every run.
- Files: `scripts/release.ts`, `release-plan.ts`, `release-version.ts`, `check-packages.ts`, `consumer.ts`, `consumer-entries.ts`,
  `changelog.ts` as far as only a release uses it, their tests in `tests/scripts/`, `.changeset/`, `package.json`, every
  `packages/*/package.json`, `README.md`, `packages/cli/README.md`, `CLAUDE.md`, `docs/spec/PROMISE.md`, `docs/roadmap/README.md`.
- Steps: every package gets `"private": true`, so that nobody publishes by accident. The scripts, changesets and their tests go. The
  packages, their names and their exports stay: they are the borders of the code. `README.md` says: clone, `npm ci`, `npm run -s dev --`.
  `PROMISE.md` loses the advice with npm and says what is true for a file of an older version. `CHANGELOG.md` stays, for what a user
  of the Studio can notice.
- Docs that this makes untrue, changed in the same commit: the paragraph "A release" in `CLAUDE.md`, "Published as" in the table of
  `CLAUDE.md` and in the package descriptions, the line about E10-07 in `docs/roadmap/README.md`.
- Proof: a search for `changeset`, `npm publish` and `npm install -g` finds nothing outside the roadmap. `npm run check` passes.
- Depends on: nothing. Size: M.
- When: before the iPhone app. Touches: nothing that is running.

### E16-19 Pictures that every batch draws again leave git
- Goal: a batch of asanas adds kilobytes to the repository, not megabytes.
- Why: the pack has 80 MB after 463 commits. 17.6 MB are 118 versions of the twelve pictures of `docs/library/families`, 26 MB are
  versions of one sheet in `examples`. Each batch of E14 writes them again.
- Files: `scripts/gallery.ts`, `examples/`, `docs/library/families/`, `docs/library/README.md`, `README.md`, `scripts/deploy-studio.ts`, `.gitignore`.
- Steps: a picture that shows the whole library or a whole series is written to `out/` and goes live with the site under `/gallery/`; the
  docs link to it there. What stays in git: the few pictures of `README.md` that show one asana, as SVG where it can be. The history is
  not rewritten: the repository is public and has clones.
- Docs that this makes untrue, changed in the same commit: the row of `npm run gallery` in the table of `CLAUDE.md`.
- Proof: a trial batch of eight asanas adds less than 100 KB to the pack (`git count-objects -v` before and after). The link check passes.
- Depends on: E16-07. Size: M.
- When: before the iPhone app. Touches: the batches of E14.

### E16-20 A notice for everything that ships
- Goal: the Studio and every package name what they contain of others, with the licence, as each licence asks.
- Why: the built Studio has no such file. E13-12, the credit for the body model that the muscles were measured against, is still open,
  and those muscles are live.
- Files: `apps/studio/src/screens/settings/`, `apps/studio/vite.config.ts`, `packages/engine/licenses/`, `scripts/notices.ts` (new),
  `docs/roadmap/E13-figures-and-muscles.md`.
- Steps: a script reads the licences of everything in the built files from `node_modules` and writes one text that the Studio serves and
  links from Settings. A licence that is not on a short list of known ones fails the build. E13-12 is done in the same commit and marked so.
- Proof: a test finds in the built site the names of the font, the pen, the PDF writer, the 3D library and the body model.
- Depends on: nothing. Size: S.
- When: before the iPhone app; the credit of E13-12 is due now. Touches: `wt-look-2027` (Settings).

### E16-21 What lives outside the repository
- Goal: somebody who has only the repository knows which services keep asanakit alive, who holds each, and what to do when one ends.
- Why: a deploy needs a login that one person has. No file says which services there are.
- Files: `docs/operations.md` (new), `CLAUDE.md`.
- Steps: one page: the code host, the host of the site and its project, the domains and where they are registered, when each has to be
  renewed, what the site costs, and how to move it to another host (it is a folder of files). No secret, no name of a person, no
  account name. `tests/claude-md.test.ts` keeps its paths true.
- Proof: a second agent that knows nothing deploys to a preview with the page alone, after it was given a login.
- Depends on: E16-07. Size: S.
- When: before the iPhone app. Touches: nothing that is running.

### E16-22 Known cases are exact, and all are one ledger
- Goal: every picture that is known to be wrong is in one file with its reason, and an entry that is no longer needed fails a test.
- Why: six picture tests carry 37 known cases. Four of them only filter their list (`in-front.test.ts:98`, `line-ends.test.ts:31`,
  `remainders.test.ts:331`, `tone-border.test.ts:182`), so an entry stays when its fault is gone. The body drawing has 144 tuned numbers
  in 50 files, and the ledger is the only measure of whether they get better or worse.
- Files: `tests/render/known.ts` (new), the six tests, `packages/engine/CLAUDE.md`.
- Steps: one list, each entry with check, asana, camera and one line of reason. Every test compares exactly, as `contour.test.ts` and
  the two lists of the library do. The file begins with the number of entries, and a test fails when it grows: a ticket that adds an
  entry has to raise the number and say why. `packages/engine/CLAUDE.md` says: a new threshold in `render/body` needs a test that fails
  without it.
- Proof: taking out an entry that is still needed fails; leaving in one whose fault was repaired fails.
- Depends on: E16-02. Size: M.
- When: before the iPhone app. Touches: `wt-hips-2027` and `wt-drawing-2027-b`, which both change these lists. Do it after both are on `main`.

### E16-23 The Studio's engine folder only hands on
- Goal: `apps/studio/src/engine` has no logic that a second app would have to write again.
- Why: the folder has 75 files and 4,812 lines. Its rule is that what it needs and does not find is added to a package. The iPhone app
  will stand on the same packages, and the review did not read the folder file by file.
- Files: `apps/studio/src/engine/`, `packages/engine/src/`, `packages/*/api.md`.
- Steps: first read every file and sort it: hands on, belongs to the browser (workers, canvas, downloads), or is logic of the engine.
  Write the list into this ticket. Move the third kind into the engine with its tests, one group for each commit.
- Proof: the list, and for each moved file a test in the package that needs no browser.
- Depends on: nothing. Size: L (split: the list, then the moves).
- When: before the iPhone app. Touches: `wt-save-screens`, which adds files there. Do it after Save is on `main`.

### E16-24 The download has a limit
- Goal: a test fails when the first visit or the files kept for use without a connection grow past a number that was chosen.
- Why: the main script is 1,438 kB (402 kB packed) and holds the whole library as text; 29 files of 5.8 MB are kept on the device,
  1.6 MB of them four fonts as TTF. The library is to double, and nothing notices.
- Files: `apps/studio/tests/build.test.ts`, `apps/studio/vite.config.ts`, `apps/studio/vite-plugin-library.ts`.
- Steps: measure what a first visit loads before the first screen can be used, packed as the site sends it. Set the limits a little
  above today, in KB. Then look for what need not be in the first script: the texts of asanas that no screen shows yet, the fonts as TTF
  before anybody makes a PDF.
- Measured on 2027-01-02, packed: a first visit is 927 KB. The four faces of the screen are 515 KB of it, the script 401 KB. On the device
  5,839 KB are kept. The limits are 960 and 6,000 KB (`apps/studio/tests/build.test.ts`).
- What is in the script, packed: the asanas and sheets as they were read 111 KB, the drawing 111, `yaml` 71, `zod` 63, the format 40, editing 31,
  the sheet builder 25, the asana editor 18, import 12, the collections 11, where a thing comes from 8. The texts as written are in a
  file of their own already (74 KB, loaded when one is asked for), and no TTF is loaded before a PDF is made.
- So about 100 KB could come later: the screens that change something, and the editing behind them. That changes `src/screens/screen.tsx`, which
  the join of E17 changes too, so it waits for the join. The faces stay whole: the licence lets a font keep its name only with every letter.
- Proof: the test fails with a planted file of 200 KB. The numbers of before and after are in the commit.
- Depends on: nothing. Size: M.
- When: before the iPhone app. Touches: `wt-look-2027`, which adds a typeface.

## After

### E16-25 One week of care each year
- Goal: the tools are renewed once a year by a written list, and never in between without a reason.
- Why: Vite and TypeScript are each one major version behind, and that is fine. What is not fine is to find it out when
  something ends. One native module, `@resvg/resvg-js`, had its last stable version in 2024.
- Files: `docs/maintenance.md` (new), every `package.json`, `package-lock.json`, `CLAUDE.md`.
- Steps: the page lists what to look at each January: the Node versions that are cared for, every direct dependency with its current
  version and whether its project is alive, the actions, the browsers the Studio is tested in, the advisories. First read the pages of
  Rapier and resvg for their state; the review could not confirm it. Then the first week by that list: Vite 8, TypeScript 7 (Vitest 5 was done on 2027-01-02),
  each in a commit of its own, each with the goldens unchanged.
- Proof: `npm run check` and the sweep pass after each step; the page has the date of the week and what was left and why.
- Depends on: E16-04, E16-12. Size: L (split by tool).
- When: after. Touches: nothing that is running, if it is done in a quiet week.

### E16-26 A trial: what is in front, point by point
- Goal: a number says how many of the known cases and tuned thresholds of the body drawing would go if depth were asked at every point.
- Why: the drawing decides once for two parts which is in front, because parts of a figure used to sink into each other
  (`render/body/precedence.ts:1`). Since E14-29 no asana has a part deeper inside another than the limit of that ticket. The rule of today has no answer for three parts in a
  ring and for parts that are equally deep, and those are most of the ledger of E16-22.
- Files: a branch only; `docs/roadmap/research-2027-01/depth-by-point.md` (new).
- Steps: on twenty asanas, ten of them from the ledger: draw Outline with depth by point along every line, and count the faults of the
  sweep before and after. Write what got better, what got worse and what it would cost. Decide there: rewrite, or close this for good.
- Proof: the page, with pictures of both ways side by side.
- Depends on: E16-03, E16-22, E13-11. Size: M.
- When: after. Touches: nothing that is running.
