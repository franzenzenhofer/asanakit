# E4 - Engine hardening

Goal: the engine depends on as little as possible, states every fact once, checks its own rules with tools,
and tells the truth about the body.

Why: for a 30 to 40 year life the risks are third-party code inside the byte output, facts that exist twice
and drift apart, and conventions that only people remember.

What the audit found:
- Runtime dependencies inside the engine's output path: `gl-matrix` (3 files, already behind own wrappers),
  `d3-path` (3 files), `d3-shape` (1 file), `perfect-freehand` (1 file). `culori` was imported nowhere and left with E2-10.
  `svgo` serves one optional CLI flag and brings advisories.
- `gl-matrix` `rotationTo` allocates its temporary vectors before the Float64 override, so every aimed bone
  carries an error of about 2e-8, and the override is a global side effect on the host application.
- Joint labels in `src/anatomy/rom.ts` are wrong on four bones (clavicle flex and abduct swapped; ankle
  abduct is called eversion but turns the toes out; wrist radial and ulnar deviation swapped; the hip bone
  swings forward and up but is called flexion and abduction). The app shows these words to users.
- Lint checks only knees, elbows, neck, ground and contact. A shoulder flexed 300 degrees passes.
- Mirroring swaps only the figure: 28 of 108 yoga poses fail lint when mirrored.
- 44 functions outside tests are longer than 30 lines, 11 boolean parameters exist; no tool enforces either.
- `src/cli` holds real logic and is excluded from coverage; `-o a.pdf` silently writes SVG.
- PNG text uses system fonts (`loadSystemFonts: true` in `src/render/raster.ts`).

Read `README.md` in this folder first. Paths are written as at commit eea40ef; after E2 apply the mapping.
Tickets of this epic touch different folders than E5 and can run in parallel with it, except where a
dependency is named.

## E4-01 Own math module
- Goal: vectors and quaternions are about 100 lines of own Float64 code; `gl-matrix` is gone.
- Why: maths does not change in 40 years, a dependency does. Removes the global side effect and the 2e-8
  error. The solver itself needs no `rotationTo` after E3-08; what is left of it serves physics.
- Files: in `packages/engine/src`: `core/vec2.ts`, `core/vec3.ts`, `core/quat.ts`, `core/angles.ts`, `core/bounds.ts` (new:
  the one place that puts bounds around points, for `core/skeleton.ts`, `render` and `standards/keypoints.ts`);
  `packages/physics/src/settle.ts` (uses the engine's `rotationTo` instead of its own copy); `packages/engine/package.json`.
- Steps: unit tests for every function first (there are none for `vec3`, `quat` and `joints` today), then replace. The
  sums keep the order of `gl-matrix`, so that every result is the same to the last bit. A vector without a direction is
  an error; who can meet one says what happens then (`gazeOf`, `bodyCapsules`).
- Proof: solved skeletons and golden files are identical; `grep -rn "gl-matrix" .` finds only this roadmap.
- Depends on: E3-08. Size: M.

## E4-02 Own path builder and spline
- Goal: SVG path strings come from own code; `d3-path` and `d3-shape` are gone.
- Why: the byte output of the engine must not depend on a third party's curve code. `d3-path` does not
  round, so callers round by hand today.
- Files: `src/render/path.ts` (new: move, line, quadratic, cubic, arc, close, all through `num()`),
  `src/render/spline.ts` (new: closed Catmull-Rom to Bezier), `src/render/anatomy.ts`,
  `src/render/annotations.ts`, `src/render/hand.ts`, `src/render/figure.ts`, `package.json`.
- Proof: golden renders byte-identical; if not, the diff is explained in the commit and the sentinel files
  are viewed.
- Depends on: E0-07. Size: M.

## E4-03 Dependency diet
- Goal: unused and avoidable dependencies are removed, the pen library can never change under us.
- Why: every dependency is a maintenance promise for decades.
- Files: `package.json`, `package-lock.json`, `src/render/raster.ts` (`optimizeSvg`),
  `src/cli/commands/render.ts` (`--optimize`), `src/render/vendor/perfect-freehand.ts` (new),
  `packages/engine/licenses/perfect-freehand.txt` (new: its MIT licence, shipped with the engine), `src/render/hand.ts`.
- Steps: remove `svgo` and the `--optimize` flag; vendor `perfect-freehand` (one file, zero
  dependencies) so the ink of every bone is under version control; upgrade `zod` to at least 4.6.6 and
  `yaml` to the current patch.
- Proof: golden renders byte-identical; `npm audit --omit=dev --audit-level=high` reports 0.
- Depends on: E0-07. Size: S.

## E4-04 Every joint word is proven against the solver
- Goal: the label of each channel in `src/anatomy/rom.ts` matches the direction the solver moves.
- Why: the words of four bones are wrong today (see the introduction) and nothing tests them.
- Files: `src/anatomy/rom.ts`, `tests/anatomy/rom-direction.test.ts` (new),
  `.claude/agents/asana-kinesiologist.md` (E6-01 already moved pronation from the wrist to the
  forearm there, as in `rom.ts` and `docs/AUTHORING.md`).
- Steps: table-driven test: move each bone and channel by +10 degrees and assert which way the end point
  goes; fix the clavicle, ankle, wrist and hip bone labels; make the agent's table agree with the code.
- Proof: the new test.
- Depends on: nothing. Size: S.

## E4-05 Lint checks the whole range of motion of authored joints
- Goal: every `joints` value is compared with the range table: warning outside the range, error far outside.
- Why: `validate.ts` reads only the hinge and neck constants although `rom.ts` claims the validator uses the
  table.
- Files: `src/anatomy/validate.ts` (251 lines today; split by responsibility into hinges, neck and ground
  files), `src/anatomy/rom-check.ts` (new), `tests/anatomy/validate.test.ts`.
- Steps: add the twist ranges that `rom.ts` lacks for knee, ankle, wrist and the girdles (E4-04 found: positive
  foot twist is eversion on both sides). The forearm range -80..85 assumes a thumb that points forward at
  rest, but the rig rests with the palm forward, which is full supination already: move the range to that
  zero.
- Proof: test: shoulder flex 300, spine flex 200 and hip abduct -170 each raise an issue; the bundled
  library has no new error (warnings are listed in the commit message).
- Depends on: E4-04. Size: M.

## E4-06 Lint checks aimed bones too
- Goal: for a bone given by direction, lint derives the local joint angles and applies the same ranges.
- Why: 111 of 121 poses use only directions; without this, E4-05 checks almost nothing in the library.
- Files: `src/anatomy/decompose.ts` (exists since E2-11: orientation to flex, abduct, twist),
  `src/anatomy/limb-fit.ts` (new), `src/anatomy/aimed-check.ts` (new, replaces `hinges.ts`),
  `src/anatomy/aimed-check.test.ts` (new), `tests/library/lint-findings.test.ts` (new), `E6-lint-findings.md` (new).
- Decided here: a roll nobody wrote is no finding. Lint turns the free rolls of a limb until the limb is as near to a body as
  its directions allow, and reports what is left. So a bent knee tells how the thigh is turned, and the toes tell it for a
  straight leg. In the trunk every roll counts, because the shoulders, the hips and the face show it. The pelvis
  has no bone to turn against. Neck and head stay with `neck.ts`.
- Since E6-20 no sound way to roll a limb is missed: `anatomy/sound-rolls.ts` works out the arcs of rolls that each joint allows, from the ends of its
  range, and sees whether they meet. The search in steps missed 2 to 3 of 100 arms whose angles lie near the ends of their ranges, by up to 3.5
  degrees. It is still there for a limb that has no sound way, to say what is least wrong.
- Decided here: within 10 degrees of the flexion axis flexion and twist are one movement and are shared as it suits the
  joint. An angle is counted the way round that is nearest to its range, so an arm a little past overhead is at 188.
- Decided here: the new findings are warnings, however far, as a bent neck is, so that the library passes while E6 repairs
  it. That ended with E6-20: an aimed joint is judged like an authored one. A knee or elbow bent the wrong way keeps the rule of E4-05, the same as
  for authored angles: a warning outside its range, an error from more than 10 degrees beyond it. `E6-lint-findings.md` has every finding of the library, a test
  holds it to what lint says in both directions, and E6-20 took the milder severity away.
- Proof: round trip test: joints to skeleton to decomposed joints within 0.5 degrees for all 21 bones; lint
  of the library lists its findings; each finding is either fixed in E6 or recorded there.
- Depends on: E4-05. Size: M.

## E4-07 Mirroring covers the whole pose
- Goal: `mirrorPose` changes everything in the table of section 5 of `docs/spec/format-v3.md`: also `contact`,
  `expect`, annotations and props; mirroring twice gives the original. The flag `figure.mirror` is gone since E3-07,
  which wrote `mirrorPose` for `figure`, with the trunk bones in `joints`, and `shows`. The camera stayed here; since E7-04
  it is mirrored too.
- Why: 28 of 108 yoga poses fail lint when mirrored (40 `contact-off-ground` errors), and 9 of them are
  mirrored by the bundled sequences today.
- Files: in `packages/engine/src`: `format/mirror.ts`, `core/rig.ts` and `edit/joints.ts` (they swapped `L` and `R` on
  their own; the one `mirrorId` for bones and landmarks is in `core/types.ts` since E3-07), `format/mirror.test.ts`,
  `props/mirror.test.ts` and `render/mirror.test.ts` (new); `tests/library/sides.test.ts`.
- Decided here: the table of the spec is data in `format/mirror.ts`, one rule for each field. The types ask for all of
  them, so a new field, prop or annotation does not compile before it has a rule. E5-12 replaces the two of the wall.
- Seen here: the text of a `line`, `plumb` or `point` stands beside its mark on a side that the renderer chooses, not the
  file. So it does not change sides with the pose.
- Proof: every bundled pose lints without errors when mirrored, with the same findings on the other side; mirror of
  mirror equals the original document; the shapes of the props are mirror images in the room.
- Depends on: E3-10. Size: M.

## E4-08 One definition of the body's measures
- Goal: head centre, heel position, limb radii and head radii are defined once and used by SVG, 3D, physics
  and keypoints.
- Why: the head centre is 0.55 along the bone in `src/core/head.ts` and the midpoint in
  `src/core/skeleton.ts`; the heel is defined differently in `src/standards/keypoints.ts` and
  `src/physics/settle.ts`; bone radius is 0.022 in the style, 0.016 in `src/three/scene.ts` and copied again
  in physics. The left hand of the keypoint export has its thumb on the inner side, the right one on the
  outer side (found in E4-04; with the palms forward both belong on the outer side).
- Decided here: the head centre is the middle of the head bone, the one the pictures already use. So the
  drawings and the golden skeletons stay as they are, and what moves is the 0.55 side: the face points of the
  keypoints and the 3D head, down by 0.0065 of the body height. Line widths and the head sizes of the styles
  other than the default are the look of a style and stay in `src/render/styles.ts`. All bones have the radius
  0.016 until E5-06 gives each its own; the table is per bone for that.
- Files: `src/core/body.ts` (new), `src/core/head.ts`, `src/core/skeleton.ts`,
  `src/standards/keypoints.ts`, `src/physics/settle.ts`, `src/three/scene.ts`, `src/render/styles.ts`.
- Seen in E2-08: in lying poses the head sinks through the mat in 3D (viparita-karani). `solveSkeleton` puts
  the lowest bone point on the ground and does not know how thick the body is. The table of this ticket makes
  the radii available; E5-14 used them, and one table, `LIMB_RADII`, has taken the place of `BONE_RADII`.
- Proof: `grep` finds each number once; test: the keypoints of a symmetric pose are mirror images; golden skeletons and
  2D pictures unchanged, 3D scenes updated on purpose.
- Depends on: E0-06. Size: S.

## E4-09 Property tests
- Goal: the laws of the engine are tested on generated input.
- Why: example tests cover the poses we thought of.
- Files: `tests/property/` (new), `package.json` (dev dependency `fast-check`: mature, maintained, MIT), `CLAUDE.md`,
  `packages/engine/src/format/yaml-text.ts` and its test in `serialize.test.ts` (the bugs found here).
- The tests are not next to the engine's source, because they import `fast-check` and share one generator. They use the
  public names of the engine only.
- The generator walks the JSON Schema that `jsonSchema` publishes, so there is no second list of fields. What a JSON Schema
  cannot say, a rule between two fields such as "a bone is in `joints` or in `aim`", is in `rules.ts`. A sort of limit the
  generator does not know is an error, a document the format refuses fails the laws, and a test asks that every field
  and every word of the schemas comes up.
- Laws of the figure: every bone keeps its length and hangs on the bone it belongs to; the lowest point of a grounded
  figure is at exactly 0; the figure of the mirrored pose is the mirror image.
- Laws of a document: parse of serialize equals the document with its defaults, and the text stays the same; digits that a
  file does not keep change no content; mirror of mirror is the identity; the hash hangs neither on the order of
  keys nor on defaults, spelling of accents or names of joint angles; `placesIn` leads to the key; a damaged text is read
  or refused with a `FormatError`. A `count: 1` is the one value that reading does not give back: section 12 of the spec.
- Laws of a variation: one that changes nothing has the content and the figure of its base; any valid variation of a valid
  pose is a valid pose; what `extractVariation` takes out, `applyVariation` puts in again, between any two
  poses; `diffPoses` finds nothing between a pose and itself, however it is written.
- Law of a sheet: pinned and resolved again it is the same sheet, with one hash all the way.
- Left out: a law for `fork`. It only puts an entry in front of a list, and `fork.test.ts` covers that.
- Found and mended here: a text of nothing but blanks and line ends, such as `"  \n"`, lost blanks when it was written; and a
  text of several lines in a map on one line, such as the `note` `"?\n-"` of a step, made a file that could not be read.
- Seen here and mended in the review of E4: `scale` and `position` had no upper limit. Far out the figure lost its digits and in the
  end fell into one point. Now `scale` ends at 10 and `position` at 100 on each axis; the spec says why at `pose.figure.root`.
- The seed is fixed, so CI is never red by chance. Another seed or more runs:
  `PROPERTY_SEED=7 PROPERTY_RUNS=2000 npx vitest run tests/property`.
- Proof: `npx vitest run tests/property`; a bug planted for a law turns it red.
- Depends on: E3-12, E3-14, E3-19, E4-07. Size: M.

## E4-10 The CLI is wiring only: render and sheet
- Goal: `src/cli/commands/render.ts` only parses arguments and calls engine functions; unknown output
  extensions are errors.
- Why: output planning, sheet spec rendering, file naming and style overrides live in the command file (251
  lines). `-o a.pdf` writes SVG; `sheet --spec` switches a pose's settle off and ignores most style flags
  without a word.
- Files: `src/cli/commands/render.ts`, `src/cli/resolve.ts`, `src/cli/output-plan.ts` (new: which kind of output,
  which format, which file names, which options do nothing there; pure), `src/cli/given-options.ts` (new),
  `src/cli/drawing-options.ts` (new), `src/cli/draw.ts` (new), `src/cli/write.ts` (new), a test next to the plan
  and to the commands, `tests/cli/render.test.ts` (new), `vitest.config.ts` (the floors of the CLI), `README.md`.
- The plan is in the CLI, not in the engine as first written: it is about file extensions, file names and
  command line options, and the engine knows none of them.
- An option without effect on the chosen output is an error that names it. `sheet` has no `--title`, because a
  contact sheet always prints the names. A sheet is made of poses, `--all`, `--sequence` or `--spec`, never of two.
- Settling is opt-in, in a sheet file as everywhere: `--settle` settles every pose, and a pose that says
  `physics: settle` is settled without the flag, until E3-09 takes that field out of the format.
- Proof: tests run the real commands on real files in a temp folder: bad extension exits non-zero; an ignored
  flag is an error, listed as a table in `output-plan.test.ts`; the command file is under 100 lines.
- Depends on: E2-10. Size: M.

## E4-11 The CLI is wiring only: info, view, export
- Goal: the same for `info.ts`, `view.ts` and `export.ts`.
- Why: lint reporting, the list shape, a hardcoded copy of the joint axes, sequence expansion with duplicate
  handling and the camera string parser live in command files; `keypoints` and `landmarks` ignore options;
  `validate` only parses.
- Files: `src/cli/commands/info.ts`, `src/cli/commands/view.ts`, `src/cli/commands/export.ts`,
  `src/cli/resolve.ts`, `src/cli/bin.ts`, `src/cli/option-values.ts` (new: from the text of an option to its value,
  the camera included), `src/cli/reports.ts` (new: what `list`, `validate` and `lint` say), `src/cli/pages.ts` (new),
  `src/cli/figure-data.ts` (new), `src/cli/output-plan.ts`, `src/library/listing.ts` (new), `src/sheet/distinct.ts`
  (new), `src/core/types.ts` (`JOINT_AXES`), `src/standards/keypoints.ts` (`KEYPOINT_FORMATS`), `src/viewer/html.ts`,
  `tests/cli/info.test.ts` (new), `tests/cli/pages.test.ts` (new), `tests/cli/closed-pipe.test.ts` (new), `README.md`.
- In the engine: what is in a listing, which poses of a practice are distinct, the axes of a joint, the keypoint
  formats. In the CLI: the string form of a camera, which only a command line has, and every text that is printed.
- `validate` and `lint` both stay, because they answer two questions: is a file of any kind written correctly, and can
  a body do this pose. Since E3-14 a sheet lists its poses, so `validate` finds a step that names another one.
- `keypoints` and `landmarks` ignored that a pose asks to be settled. They settle now like every other command, and
  have `--settle`. `--lib` next to nothing but pose files is an error everywhere.
- A reader that closes the pipe ends the program without a message and with status 141, not 0: the work is not done.
- Proof: tests on the real CLI; each command file under 100 lines; `asanakit vocab` prints only data
  exported by the engine.
- Depends on: E4-10. Size: M.

## E4-12 The compiler and the linter enforce the conventions
- Goal: named exports only, no boolean parameters, no TODO comments, exhaustive switches and the remaining
  strict compiler flags are errors.
- Why: these are rules of the project that no tool checks.
- Files: `eslint.config.js`, `tsconfig.base.json`, `tests/scripts/lint-rules.test.ts` (new), the boolean parameter
  sites (`src/render/annotations.ts`, `src/render/hand.ts` with its callers `props.ts` and `teaching.ts`,
  `src/three/scene.ts`, `src/cli/given-options.ts`, `editor/app/state/history.ts`, `editor/app/state/storage-notice.ts`,
  `editor/app/ui/slider-row.tsx`, `editor/app/editor/props-panel.tsx`), `tests/global-setup.ts` (a default export), and
  the places where a key of an index signature was read with a dot.
- Steps: add `noUnusedLocals`, `noUnusedParameters`, `noPropertyAccessFromIndexSignature`,
  `noUncheckedSideEffectImports`; lint rules `no-restricted-syntax` for default exports (config files
  exempt) and boolean parameters, `no-warning-comments`, `switch-exhaustiveness-check`; replace each boolean
  parameter with an options object or two functions.
- A switch with a written `default` counts as exhaustive: the walks through a schema switch over the types of zod, which
  are more than the format uses, and their `default` throws or says what the rest means. No switch over a union of our
  own has a `default`, so a new prop, annotation or shape is an error wherever it is forgotten.
- Proof: `npm run lint` and `npm run typecheck` green; a planted default export fails lint. The test plants the bad and
  the good form of every rule.
- Depends on: E2-15. Size: M.

## E4-13 One bundled font
- Goal: PNG output is byte-identical on every machine.
- Why: `renderPng` loads system fonts, so text differs between macOS and Linux. The project claims PNG is
  deterministic.
- Files: `src/render/raster.ts`, `packages/cli/src/fonts.ts` (new), `packages/engine/fonts/` (new: one font under
  the SIL Open Font License, with its licence file), `src/render/font.ts` (new: its name and faces),
  `src/render/raster.test.ts`, `tests/render/font.test.ts` (new).
- Steps: `loadSystemFonts: false`, load the bundled font; the SVG names the same family so browser print
  and PNG match when the font is installed. PNG and PDF never use another font: a missing font file is
  an error. The font must contain the letters of
  IAST Sanskrit (for example ṇ, ś, ā, ṛ, ṅ). The design names the font: Source Sans 3, upright and italic
  (`docs/design/README.md`, section Lettering; its licence file says SIL Open Font License 1.1, read on
  2026-12-25). Check the Sanskrit letters in the files before bundling; if one is missing, say so in the
  commit and choose the nearest OFL font that has them, in the design too. The PDF writer (E7-10) embeds
  the same file, so after E2 it lives in the engine package as an exported asset.
- Mended in the review of E4: resvg left out a letter that the font lacks, without a word. Now it is an error for a PNG and for a
  PDF, in the same words, and it names every such letter. The engine has the list of characters (`render/font-widths.ts`).
- Proof: PNG hashes of 5 poses with titles are equal on macOS and in CI; PNG keys enter the golden manifest.
- Depends on: E0-07. Size: S.

## E4-14 Function length is enforced
- Goal: `max-lines-per-function` 30, blank lines and comments not counted, is an error everywhere outside tests.
- Why: 44 functions broke the rule when this was planned. The tickets since then split all but eight on their way: in
  `render/camera.ts`, `standards/keypoints.ts` (2), `html.ts` (2), `viewer/stage.ts`, `viewer/turn.ts` and the Studio's
  `tests/open-page.ts`. Without a tool they come back.
- Files: one run for the whole repository: `eslint.config.js`, `tests/scripts/lint-rules.test.ts`, `CLAUDE.md`,
  `packages/engine/src/render/camera.ts`, `packages/engine/src/standards/keypoints.ts`, `packages/three/src/html.ts`,
  `packages/three/src/html-page.ts` (new: the frame both pages share), `packages/three/src/viewer/stage.ts`,
  `packages/three/src/viewer/turn.ts`, `apps/studio/tests/open-page.ts`.
- The Studio keeps the rule too. The app before it was exempt until E9-44 removed it.
- Steps: split by responsibility, never mechanically; a list becomes data beside the function.
- Proof: `npm run lint` with the rule on; the test plants a function of 31 lines, which is refused, and one of 30, which
  is accepted; goldens unchanged; the pages of all bundled poses byte for byte the same.
- Depends on: E4-12, and E5-11 for the render package. Size: M.

## E4-15 Lint issues are data, and joints have plain words
- Goal: every issue carries a code, a severity and its numbers (bone, side, measured value, limit); every
  joint channel has a plain-language pair next to the anatomical term.
- Why: the Studio writes its own sentence for a teacher ("this knee bends further than a knee can") and
  offers a one-tap fix. Today an issue is an English sentence only, and the vocabulary is anatomical only
  ("flexion", "abduction").
- Files: `src/anatomy/rom.ts` (plain words per channel: "Bend / Straighten", "Out to the side / To the
  middle", "Turn out / Turn in"), `src/anatomy/issue.ts` (the codes and the data of each),
  `src/anatomy/issue-message.ts` (new: every sentence, made from that data), the checks `rom-check.ts`,
  `neck.ts` and `ground.ts` beside them, `src/anatomy/joint-name.ts`, `src/core/types.ts` (`sideOf`), `src/anatomy/issue.test.ts` (new),
  `src/anatomy/plain-words.test.ts` (new: the solver moves the way each word says).
- Proof: test: every issue code is in the exported list and has a data shape; every channel of every bone
  has plain words, except the twist of the wrist, which gets no button; the CLI output of `lint` is unchanged but
  for two joint names: "shoulder girdle" is now "collarbone" and "half of the pelvis" is now "hip bone".
- Depends on: E4-05. Size: S.

## E4-16 A block that goes again leaves the arm as it was
- Goal: `removeProp(addProp(pose, 'block'), 'block')` gives the figure back, also when the arm only just reaches the floor.
- Why: the hand goes up onto the block and down again by two searches, and the second one does not know the way back. Where a straight arm reaches the
  floor exactly, it takes another way down. Found in simhasana-ii (E14-13): with straight arms the right elbow was bent by 19 degrees afterwards. Its upper arms were
  then turned by 2 degrees, so that the hands reach, and the elbows are bent by 2 degrees afterwards. Turned back by 1 or 2 degrees the fault is there again (20 and 19).
- Measured on 2027-01-02 over the 42 asanas that take a block, in fractions of stature, the landmark that moves most: ardha-purvottanasana 0.074 (wrist),
  ardha-baddha-padmottanasana 0.049 (elbow, bent 31 instead of 22 degrees), purvottanasana 0.038 (wrist), prasarita-padottanasana-c 0.035 (wrist), laghu-vajrasana 0.022
  (hand), utthan-pristhasana 0.017 (hand). The other 36 move by 0.015 or less. `tests/edit/use-prop.test.ts` asks for 0.003, of the triangle alone.
- Not meant: the claims and contacts that a block makes untrue do not come back, as `use-prop.ts` says.
- Files: `packages/engine/src/edit/hand-block.ts`, `hand-down.ts`, `tests/edit/use-prop.test.ts`.
- Steps: the test first, over every asana that takes a block. Then let the way down begin with the arm as it is and change as little as possible; where the hand does not
  reach with the elbow as it was, the shoulder gives way before the elbow bends.
- Proof: the test, with one limit for all of them.
- Depends on: nothing. Size: M.
