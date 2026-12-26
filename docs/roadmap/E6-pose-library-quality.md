# E6 - Pose library quality

Goal: every bundled asana is the asana its name says, from every side, checked against a named reference,
with consistent names and metadata. The Ashtanga Primary Series is complete and printable.

What the audits found:
- Lint passes all 108 yoga poses. The visual review of all 108 (every pose looked at from at least two
  cameras) rated 46 OK, 33 minor, 29 wrong. These verdicts come from the reviewing agent's own knowledge of
  the asanas, not from a cited reference. This epic repeats the review against references.
- The wrong ones are mostly one kind: the defining contact is missing. Lotus is a kneel, Bound Angle has the
  knees up and the soles apart, the wide-angle legs are not wide, Janu Sirsasana A has its bent knee
  upright, Marichyasana C and D have 0 degrees of twist and the hands 0.53 figure heights apart.
- Cause: 82 of 121 poses default to the side camera and were authored to look right from there.
- Several asymmetric poses are authored on the right side, others on the left; nothing records which.
- The folder contradicts `family` for 49 of 108 poses (`ashtanga/` is a tradition, not a family).
- 106 of 108 poses repeat their family as a tag; tags encode sequence membership and are out of date.
- The Primary Series sheet omits 11 existing poses; its Surya Namaskara B differs from the standalone file.
  24 Primary postures and stages are missing from the library (list verified in
  `docs/library/references.md`).
- The reviewer agent (`.claude/agents/asana-kinesiologist.md`) has no render-and-look step and no vocabulary
  for bone directions, which are most of the data.

Rules for this epic:
- A pose ticket is done when its `expect` relations pass (E3-10), lint is clean, the pose has been looked at
  from front, side and three-quarter with `npm run look -- <id>`, and its `review` field names the
  reference.
- Pose files are data. If a pose cannot be authored correctly because the renderer or rig is wrong, stop,
  write down what is missing, and open a ticket in E5. Never bend a pose to look right from one camera.
- Batches touch disjoint files and can run in parallel.
- `E6-lint-findings.md` lists, pose by pose, every joint that lint finds outside its range (E4-06). Whoever repairs a pose
  takes its lines out in the same commit; `tests/library/lint-findings.test.ts` fails until they are gone, and it fails on a
  finding that is not listed. A finding that turns out to be right for the asana stays, with the reference in the pose's `review`.
- A figure that breaks a claim of its own `expect` is an error in lint, for a bundled pose as for any other (E6-11). A claim is
  changed only with the reference in hand, never to let a figure pass.

- Whoever changes a pose file runs `npm run revisions:update` before the commit, and again after a rebase (E6-18). A sheet that was made
  with the old drawing keeps it.

Hands and feet: since E5-08 the styles with a body draw a palm with a thumb and a sole, so the roll of these bones shows. The
poses that pressed with the back of the hand, or stood on a tilted sole, were repaired by E6-20; the list that stood here is empty.

Read `README.md` in this folder first. Paths are written as at commit eea40ef; after E2 apply the mapping
(`poses/` becomes `packages/library/poses/`).

## E6-01 A reviewer agent that looks
- Goal: `.claude/agents/pose-reviewer.md` reviews poses with a fixed protocol and returns one result line
  per pose.
- Why: see above. The existing agent mixes pose review with interface language and mobile layout.
- Files: `.claude/agents/pose-reviewer.md` (new), `.claude/agents/asana-kinesiologist.md` (slimmed to
  interface language).
- Steps: protocol: read the reference entry, render front, side, three-quarter and the pose's own camera,
  look, check the list (floor contacts, grips and binds, twist, knee and foot placement, which side is
  shown, gaze, breath, names, muscles, default camera), write the `expect` relations, give the verdict
  `pass`, `fix` (with the corrected YAML) or `blocked` (with the engine limit). Vocabulary for bone
  directions (azimuth, elevation, twist) as well as joint channels. Model for the agent: Sonnet for the
  batch work, the lead reviews the contact sheets.
- Proof: a dry run on tadasana, padmasana and marichyasana-c returns three lines; padmasana and
  marichyasana-c are `fix`.
- Depends on: E0-04. Size: S.

## E6-02 The references
- Goal: `docs/library/references.md` names the reference for every pose and the canon lists this epic works
  from, each entry with page or plate.
- Why: the lists of missing postures and the verdicts in the audits are from memory. Before poses are
  rebuilt or added, the form of each asana must come from a source.
- Files: `docs/library/references.md` (new).
- Steps: Ashtanga forms and the order of the Primary Series: Sri K. Pattabhi Jois, Yoga Mala. All other
  asanas: B.K.S. Iyengar, Light on Yoga (plate numbers). Where the two differ, the pose in the Primary
  Series follows Yoga Mala and a second pose carries the other form. Checked: for setu-bandhasana the two
  books do not differ (straight legs, on the crown), and the bridge is already `setu-bandha-sarvangasana`.
  For matsyasana both have lotus legs and differ in the arms; the straight-leg form in the library today is
  a modern variant and becomes `matsyasana-straight-legs`.
  Verify the three lists below against the books and correct them; mark every line with its page or plate.
  If a book is not available as text, use the publisher's or the lineage institute's own published sequence charts
  and give the URL.
- Proof: every bundled pose id and every pose in the three lists has a reference line; the lead reads it.
- Depends on: nothing. Size: M.

## E6-03 Folders follow the family
- Goal: `packages/library/poses/yoga/<family>/<id>.pose.yaml` for every pose, `packages/library/poses/sheets/<id>.sheet.yaml` for
  every sheet.
- Why: one fact in one place: the folders were traditions and plurals, and none but `core`, `restorative`, `seated` and `standing` was a family.
- Files: the pose files whose folder is not their family and the 4 sheet files (moved with `git mv`, content unchanged),
  `packages/library/src/read-files.ts` and `packages/engine/src/search/search.ts` with their tests, `tests/library/integrity.test.ts`, `docs/AUTHORING.md`.
- Steps: the integrity test asserts folder equals `family` and file name equals `id`, and that the sheets lie in `sheets/`.
  `ashtanga/primary.sheet.yaml` is `sheets/ashtanga-primary.sheet.yaml` now, after its id.
- Found by the move: the library was listed by path, and among equal finds the search keeps that order. So a folder decided which
  asana was found first: in the new folders "Sarvanga asana" gave the Bridge before the Shoulderstand. Now `searchPoses` puts the
  name of which least is missing first, as after a slip (E9-07), and the files come in the order of their ids, which decides what
  is still equal (Prasarita Padottanasana A to D).
- Proof: the test; goldens, revisions and hashes unchanged.
- Depends on: E3-17. Size: S. Run before the content tickets, never in parallel with them.

## E6-04 Every asymmetric pose shows its right side
- Goal: all asymmetric poses are authored on the right side and say `shows: right`.
- Why: one convention (right side first, as in the Ashtanga count) makes labels and sheets predictable.
- Files: the asymmetric pose files that show the left side today (among them utthita-trikonasana,
  anjaneyasana, parsvottanasana; the full list comes from the mirror test of E3-07).
- Steps: first correct `shows` where it contradicts "Which side is right" in `docs/library/references.md`, then mirror the data with
  the engine's `mirrorPose` and the serializer, by script; look at each. Mirroring alone would keep a wrong word wrong.
  Measured on the solved figures of the Primary sheet (E6-15), nine poses say `shows: left` and show the right side of the reference:
  utthita-hasta-padangusthasana (its B is correct, so on the sheet the two stages of one side stand on different legs),
  ardha-baddha-padma-paschimottanasana, triang-mukha-eka-pada-paschimottanasana, janu-sirsasana-a, marichyasana-a, -b, -c
  and -d, supta-padangusthasana. For these the word changes and the figure stays. So it is for vrksasana, when the bent leg counts as the right one.
- Result: 48 poses are asymmetric. Measured on the solved figures, 6 were right in word and figure (triang-mukha-eka-pada-paschimottanasana
  since E6-10), in 16 only the word was wrong, and 26 were drawn on the left and are mirrored, with their text. The rule for each is in
  `docs/library/references.md`. vrksasana got the word: its bent leg is the lifted one, as in utthita-hasta-padangusthasana.
  A pose seen from `side` is seen from `left` after mirroring, so the picture is the mirror image and the near side stays near.
- Proof: `tests/library/right-side.test.ts`: no bundled pose has `shows: left`, and each figure is measured by its rule; the golden renders of the flipped poses are
  updated on purpose; sheets with `side: both` print R then L.
- Depends on: E3-07, E4-07, E6-03. Size: M.

## E6-05 Names, tags and vocabulary in the data
- Goal: every pose has a correct name record, standard drishti, and tags that say something its other
  fields do not.
- Why: `eka-pada-koundinyasana` was named "Eight-Limbed Sage Pose II" (that is Astavakra), "Bridge" and "Bridge Pose" were two
  different poses, tags repeated families and sheets, 24 poses had a muscle both engaged and stretched, and pyramid, reverse
  plank, plow or butterfly found nothing. (That `samasthiti` had no right hand was mended before this ticket.)
- Files: all pose files (metadata only, 23 of them in the folder of another family), `docs/AUTHORING.md` (the rules for ids,
  families, tags and muscles), `docs/library/references.md` ("Names in use": the page of every alias), `RECOMMENDED_TAGS` in the
  engine's vocabulary, and the search.
- Decided, ids: `ch` for `c`, but `s` for `ś` and `ṣ`, as 25 ids have it; `sh` stays in ashtanga-namaskara and uttana-shishosana.
  This ticket used to ask for `sh` everywhere, which would have renamed those 25 for a spelling the search folds anyway.
- Decided, families: what the spine does comes before what the figure stands on, as `twist` and `backbend` always had it. So all
  forward folds are `forward-fold`, both Marichyasana twists are `twist`, all planks are `arm-support`, the lizard stands with the
  other lunges.
- Decided, tags: 13 words, in the engine beside the families, with their meaning in `docs/AUTHORING.md`. The search reads the
  family itself, because no tag repeats it any more.
- Decided, muscles: a muscle is in both lists only where the two halves of the body differ. 18 poses, each with its reason in the
  test; the other six were resolved. Hamstrings are not stretched in a body that stands straight on its head, hands, forearms or
  shoulders.
- Proof: `tests/library/names-and-tags.test.ts`: no name, Sanskrit name or alias belongs to two poses, no tag equals a family or a
  sheet, what teachers type finds its pose; the list of names that two poses share in `tests/library/search.test.ts` is empty;
  lint clean.
- Not confirmed: see the end of "Names in use" in `docs/library/references.md`.
- Depends on: E3-05, E3-06, E6-03. Size: M.

## E6-06 `expect` relations for every pose with a defining contact
- Goal: each pose that is defined by a bind, a grip, a contact, a twist or a stance width states it.
- Why: so that the wrong poses fail lint before they are fixed, and stay right afterwards.
- Files: the pose files (only the `expect` block is added), `packages/library/poses/known-wrong.json` (new),
  `packages/cli/src/known-wrong.ts` (new), `tests/library/claims.test.ts` (new), and the files E6-11 names.
- Steps: write the relations from the reference, not from the current figure. A pose without `shows` is the same on both sides,
  so a claim about its left side is enough. Until the poses are repaired, the false claims of the poses in `known-wrong.json`
  are reported as warnings. The list counts for the bundled poses only, never for a file or for `--lib`, and the engine knows
  nothing of it.
- Result: 107 poses have claims. `tadasana` has none: nothing in it touches, holds, turns or stands wide. 69 poses break a claim:
  27 of the 29 rated wrong in the visual review, 27 of the 33 minor ones and 15 of the 46 rated OK, because the review did not
  use the references. Most of those 15 have the hands or the feet a hip or shoulder width apart where the reference joins them.
  Two poses rated wrong keep all their claims:
  - `kurmasana`: the review missed legs over the shoulders. By the reference (LOY 364, AYD) the arms go out to the sides under the
    knees. The reason of the verdict was wrong, but so was the figure, as E6-11 found: its arms lay over the legs.
  - `viparita-karani`: only the wall is missing at the legs, and `expect` has no contact with a prop, on purpose (E3-10).
  `savasana` was rated wrong for its camera, which no claim can say; it is on the list because its arms lie against the body.
- Proof: `tests/library/claims.test.ts`: the list has exactly the ids of the poses that break a claim. Lint fails when a listed
  pose keeps all its claims, when an unlisted one breaks one, and when an id on the list is no pose.
- Depends on: E3-10, E6-01, E6-02. Size: M.

## E6-07 Fix batch A1: the seated basics
- Goal: janu-sirsasana-a (bent knee on the floor), baddha-konasana (knees out and down, soles together),
  padmasana (feet on the opposite thighs), upavistha-konasana (legs wide), balasana (hips on the heels) are
  correct in 3D.
- Why: sequence and beginner poses that are visibly not the posture.
- Files: those 5 pose files.
- Steps: per pose the reviewer protocol. All directions are those of the room: none of the five tips its `root`.
- Result: all claims of the five hold, none was changed. Four are clean in lint. The Lotus keeps two warnings that are true: its hips
  turn out 105 degrees and the range ends at 75. The range stays, because no source supports more for every pose; the numbers and
  the sources are in `E6-lint-findings.md`. The trial Lotus of E6-01 was not used: measured today, its left knee bends the wrong way.
  What the body model does not give:
  - A hip of the rig flexes 145 degrees against the pelvis, so in the two seated folds the pelvis still rises by 35 and 42 degrees
    and the back bends for the rest.
  - The hip joints are 0.17 apart. With the bent thigh of janu-sirsasana-a 96 degrees out, the toes end 0.10 from the axis of the
    other thigh, so the sole points at the inner thigh and does not quite touch it.
  - An arm is 0.365 long. The hands of upavistha-konasana reach the outer edges of the feet with the legs 90 degrees apart, the low
    end of the reference, and not with 102.
- Proof: `expect` passes; front, side, three-quarter and top looked at; removed from the allow-list.
- Depends on: E6-06. Size: M.

## E6-08 Fix batch A2
- Goal: marichyasana-a and marichyasana-c (bound hands, C with a real twist), vrksasana (foot against the
  standing leg), savasana (default camera from above), utthita-hasta-padangusthasana (hand holds the toe,
  trunk folded, chin to the shin of the lifted leg) and utthita-hasta-padangusthasana-b (hand holds the toe,
  leg to the side), setu-bandhasana (crown and feet on the floor, legs straight, arms crossed on the chest),
  supta-baddha-konasana (soles together) are correct.
- Files: those 8 pose files.
- Result: all 8 keep every claim and are off the list and out of `E6-lint-findings.md`. The figures of the two binds, the holds and
  the crossed arms are angles under `joints`, found by a search inside the ranges of `rom.ts`. The trial marichyasana-c of E6-01 was
  not used: measured again, its left forearm passes through the body. Four default cameras changed, because the side view hides what
  defines the pose: savasana (top), setu-bandhasana, marichyasana-a and marichyasana-c (between side and front or back).
  Still shown on the left, for E6-04: the five with `shows`.
- Proof: as E6-07.
- Depends on: E6-06. Size: M.

## E6-09 Fix batch B1
- Goal: malasana (hips below the knees, elbows inside the knees, palms together), ustrasana (hands on the
  heels), vajrasana (hips on the heels), garudasana (legs and arms wrapped), skandasana (deep side lunge),
  viparita-karani (legs on the wall) are correct.
- Files: those 6 pose files.
- Result: all claims of the six hold, none was loosened, and lint is clean. viparita-karani has one more, for the pelvis raised on
  the folded blanket of its reference. Except for viparita-karani the figures are angles under
  `joints`, found by a search inside the ranges of `rom.ts`. The wall of viparita-karani stands 0.042 from the hip joints, which is
  the depth of the joint in the body, so the seat and the heels touch it. Its legs and the thigh of skandasana were no longer
  rolled wrongly: E3-08 had repaired that. garudasana and skandasana still show the left side, for E6-04.
- Proof: as E6-07. viparita-karani is not on the list, because no claim can name the wall: `tests/library/wall.test.ts`, which
  measures the distance to it, is its proof.
- Depends on: E6-06; viparita-karani also E5-12. Size: M.

## E6-10 Fix batch B2
- Goal: ardha-matsyendrasana (arm hooked outside the knee, twist), parivrtta-utkatasana (elbow outside the
  opposite knee, twist), kapotasana (elbows on the floor), marichyasana-b and marichyasana-d (half lotus,
  bind, D with twist), ardha-baddha-padma-paschimottanasana (half lotus, bind), ananda-balasana (hands hold
  the feet), matsyasana (lotus, hands hold the feet) are correct; the straight-leg fish of today is kept as
  `matsyasana-straight-legs`.
- Files: those 8 pose files, `matsyasana-straight-legs.pose.yaml` (new).
  A leg in Lotus turns out about 105 degrees in the hip, a warning that is true (E6-07): copy the idea from padmasana.
- Result: all claims of the nine hold, none was changed. Five are clean in lint; the four with a leg in Lotus keep the true warning of
  the hip. What the body model does not give:
  - marichyasana-d: an arm is 0.365 long. Led over the raised knee and round the front of its shin, the left hand ends at the left
    front of the waist, 0.146 from its centre, and the right hand meets it there. The clasp behind the back of the reference is not reached.
    An arm that runs along the outside of the thigh gets there, but it does not wrap the shin, so it was not used.
  - ardha-matsyendrasana: the left hip joint, over the folded leg, is 0.050 above the floor, so `contact` names only the right one.
    That the foot stands across the other thigh no claim can say: a first figure kept them all with the foot on the wrong side.
  - matsyasana: the left shin lies on the right one, and the left knee is 0.038 above the floor.
- Proof: as E6-07.
- Depends on: E6-07 (the lotus leg is solved there). Size: M.

## E6-11 Fix batch C, and the allow-list goes
- Goal: astavakrasana and kurmasana are correct (parsva-bakasana is, since E6-12); the list `known-wrong.json` of E6-06 is gone and a
  false claim is an error everywhere.
- Why: the list was work in progress of this epic, not a feature.
- Files: the 2 pose files; gone are the list, `known-wrong.ts` of the CLI with its test, `isFalseClaim`, `knownWrongLines` and the
  parameter `knownWrong` in `packages/cli/src/reports.ts`, `KNOWN_WRONG` in `packages/library/src/read-files.ts` and the name in
  `scripts/check-packages.ts`, and in the Studio `engine/drawing-check.ts` with its test and message. `tests/library/claims.test.ts` expects no pose at all that breaks a claim.
- Result: both poses keep their claims, none of which was changed, and are clean in lint. The figures are angles under `joints`.
  - astavakrasana: the pelvis stands on its side, so one thigh passes over the left upper arm and the other under it. The right ankle
    crosses over the left. The legs point 16 and 27 degrees forward of the side, because the arm is in front of the hips. The rig
    needs a turn of 59 degrees between hips and chest for it, inside the ranges.
  - kurmasana: E6-06 took the figure for right, because every claim held. It was not: the arm crossed 0.005 above the leg, and the hips
    flexed 172 degrees. `stacked: [kneeL, elbowL]` compares knee and elbow, which are not above one another, and no relation says that
    one limb crosses under another. With hips that end at 145 degrees the pelvis cannot lie flat, so the lower back is round.
- Proof: as E6-07; lint clean with no allow-list; `git grep known-wrong packages scripts tests` finds nothing.
- Depends on: E6-07 to E6-10, E6-12. Size: M.

## E6-12 The 33 minor defects
- Goal: every pose rated minor in the visual review is corrected or its verdict is overturned with the
  reference, and so is every pose of `known-wrong.json` that E6-07 to E6-11 do not name.
- Why: examples: arms that should be straight (dandasana), a back that should be level (bharmanasana), hands
  that do not reach (gomukhasana, natarajasana), feet that hover (uttanasana), support hand floating
  (vasisthasana).
- Files: one run per family, files disjoint: (a) standing and standing twists, (b) seated and seated twists,
  (c) backbends and core, (d) inversions, restorative and arm balances.
- Steps: the defect per pose is listed in `audit-2026-12-25/F-visual-review.md` (all 108 verdicts of the audit);
  each run updates the lines of its poses with the new verdict and the reference.
  26 of the 33 are on the list of E6-06 and leave it here (matsyasana, a 27th, left it in E6-10); lint says what each one lacks. So do 15
  poses that the review rated OK and the reference does not:
  ardha-navasana, camatkarasana, halasana, navasana, parsvottanasana, pincha-mayurasana, prasarita-padottanasana-a, purvottanasana,
  samasthiti, sirsasana, supta-padangusthasana, urdhva-hastasana, utthita-trikonasana, virabhadrasana-a, virasana.
- Result of run (b): agnistambhasana, bharadvajasana, dandasana, eka-pada-rajakapotasana, gomukhasana, parivrtta-janu-sirsasana,
  paschimottanasana, sukhasana, triang-mukha-eka-pada-paschimottanasana and virasana. All claims hold and none was changed. Eight are
  clean in lint; the hips of agnistambhasana and gomukhasana keep two warnings each that are true (`E6-lint-findings.md`).
  - gomukhasana changed its legs, not its arms: the right knee is on top now, so it says `shows: right`. sukhasana has one shin in
    front of the other, so it is no longer the same on both sides and says `shows: right`.
  - triang-mukha-eka-pada-paschimottanasana and parivrtta-janu-sirsasana were drawn on the right side all along and said
    `shows: left`. They say `shows: right` now: the folded or bent leg names the side (`docs/library/references.md`).
  - In parivrtta-janu-sirsasana the chest faces to the side, 6 degrees below level. The reviewer's figure turned it 43 degrees up, but
    with 47 degrees of rotation in the lower back, where the range ends at 10. We kept the ranges.
  - The knees of sukhasana are 0.07 and 0.08 above the floor, over the feet, as the reference has it, so `contact` does not name them.
  - supta-matsyendrasana lies on its back and belongs to run (d). Its file is in `seated/`, its family is `twist`.
  Run (d), last: the head of karnapidasana is bent 120 degrees forward on the chest, both fishes are
  within the range since E6-10. Beyond about 100 no neck goes. When
  it is corrected, make it the rule in `packages/engine/src/anatomy/neck.ts`: a bent neck is a
  warning up to 100 degrees and an error beyond.
- Result of run (a), 23 poses: samasthiti, urdhva-hastasana, uttanasana, ardha-uttanasana, padahastasana, utkatasana, virabhadrasana-a,
  virabhadrasana-b, viparita-virabhadrasana, utthita-trikonasana, parivrtta-trikonasana, utthita-parsvakonasana, parivrtta-parsvakonasana,
  prasarita-padottanasana-a to -d, parsvottanasana, natarajasana, parighasana, urdhva-prasarita-eka-padasana, utkata-konasana and
  vrksasana. All keep every claim, have no lint finding, and are off both lists. The figures were found by a search inside `rom.ts`.
  Decided there: one claim was wrong, not the figure: vrksasana said the toes touch the standing knee, while the reference puts only the
  sole on the inner thigh. The claim is now `stacked: [toeR, kneeL]`, toes down. samasthiti lost `shows`: it is the same on both sides.
  In the wide poses to the side the pelvis turns 30 to 40 degrees toward the front leg and the chest turns back, because no hip opens
  that far alone. The clasped arms of prasarita-padottanasana-c end 0.02 above the floor.
  A new claim: in urdhva-prasarita-eka-padasana the chest is at the standing knee. The front thigh of the two warriors is level now, so
  `tests/edit/drag.test.ts` lowers the hips of virabhadrasana-b by 5 percent instead of 10. Still shown on the left, for E6-04.
- Result of run (c), backbends and core: ardha-navasana, navasana, purvottanasana, camatkarasana, salamba-bhujangasana, bharmanasana, and
  marjaryasana and bitilasana, whose family `transition` no run names. All keep their claims, none of which was changed, and are clean in
  lint. The figures are angles under `joints` inside the ranges of `rom.ts`, and pressing hands have the palm down.
  - ardha-navasana follows Light on Yoga, with the hands behind the head. The arms forward are a variation and are gone.
  - The arm of the rig is 0.31 long to the wrist and its thigh 0.245. On hands and knees the shoulders therefore stand 0.065 higher than the
    hips. In bharmanasana the shoulder blades draw together by 15 degrees, so the back rises 8 degrees and not 13. Level it cannot be.
  - camatkarasana still shows the left, for E6-04.
- Result of run (d), inversions, restorative, arm balances and lying poses: sirsasana, adho-mukha-vrksasana, pincha-mayurasana,
  salamba-sarvangasana, halasana, karnapidasana, supta-padangusthasana, supta-virasana, apanasana, makarasana, parsva-bakasana,
  vasisthasana, tittibhasana, eka-pada-koundinyasana, and supta-matsyendrasana, which lies on its back though its file is under `seated`.
  All keep their claims, none of which was changed, and are clean in lint. The figures are angles under `joints`.
  - A figure upside down that faces the front has `root: { yaw: 180, pitch: 180 }`. With the pitch alone it needed a neck or a lower
    back twisted by 180 degrees. No bundled pelvis is back to front any more, so
    `tests/library/limb-roll.test.ts` has no list of them.
  - The neck rule stands: a warning up to 100 degrees, an error beyond. No bundled pose breaks it.
  - supta-padangusthasana presses its thigh with the free hand (Light on Yoga), so that hand is no longer a contact with the floor.
    supta-virasana has its feet on the floor and now says so, and supta-matsyendrasana its head, elbows, right hip and left ankle.
  - parsva-bakasana, tittibhasana and makarasana have a new camera, because the old one hid the legs or the arms.
  - Left to other tickets: the one-sided poses still show the left, and supta-padangusthasana says `shows: left` while its right leg is up
    (E6-04); the gaze of halasana is the navel and the reference says nose, and the hamstrings are listed as stretched in
    four upright inversions, where hips and knees are straight (E6-05).
- Proof: per pose as E6-07; the review file has a verdict line for all 108 poses; test: a neck bent 100
  degrees is a warning, 101 an error, and the bundled library has no error.
- Depends on: E6-06; the neck rule in run (d) also E6-10. Size: L, one session per family.

## E6-13 Default cameras
- Goal: each pose's own camera shows its defining shape, and the poses of one sheet are seen from places that belong together.
- Why: savasana from the side is one horizontal line; Lotus and Bound Angle from the side hide the legs. Since E6-04 nine poses with
  `camera: left` faced picture-left, while the symmetric side views face right, and the leg that defines them was the far one.
- Files: the pose files whose camera changes, `docs/AUTHORING.md` (the rule), `tests/library/cameras.test.ts` (new).
- Decided, the rule: "The camera" in `docs/library/README.md` (in `docs/AUTHORING.md` until E10-02). A side view is seen from the figure's right and faces
  picture-right, as the AYCT chart has it. With every pose on its right side this also makes the shown side the near one, so the
  two wishes never compete.
- Decided, not the largest projected area alone: it would show a plank from above. It was measured for every pose from nine
  places, the length seen of the limbs that `expect` names and how much of it lies clear of other limbs, and used to choose among
  the views the rule allows.
- Result: 41 poses have another camera. No figure changed. All seated folds over a straight leg are seen from one place;
  Marichyasana B and D, with a leg in half lotus, from 30 degrees nearer to the front. The three upright inversions are turned by
  180 degrees in their root, so their side view is `left`. eka-pada-rajakapotasana keeps a view from its left front: from the
  right its front shin is foreshortened.
- Proof: `tests/library/cameras.test.ts`; contact sheets of all poses at their own camera and of every changed one before and after,
  looked at; goldens updated on purpose, the skeletons unchanged.
- Depends on: E6-04, E6-11, E6-12. Size: S.

## E6-14 Variations instead of copies
- Goal: a bundled pose that is another one with a difference is stored as `extends` plus overrides, so a correction of the base reaches it.
- Result: four files, not about 25. The list this ticket had was made before the figures were corrected one by one from their references
  (E6-07 to E6-10). Since then most of its pairs have no limb in common any more, and a variation of them would repeat nearly every bone.

  | Variation | Base | Lines | The same to the degree |
  |---|---|---|---|
  | `forearm-plank` | `phalakasana` | 47 to 34 | trunk, head and legs |
  | `viparita-virabhadrasana` | `virabhadrasana-b` | 53 to 43 | both legs, the stance on the mat |
  | `marichyasana-c` | `marichyasana-a` | 57 to 46 | the straight leg, the seat, the camera |
  | `utthita-hasta-padangusthasana-b` | `utthita-hasta-padangusthasana` | 54 to 47 | the standing leg |

- Left whole, with the reason:
  - prasarita-padottanasana A to D: forms of one asana, but their legs differ by 1 to 3 degrees and their trunks by up to 26, so only the
    feet, or not even those, would come from the base. When somebody corrects them again, one stance for all four makes them variations.
  - uttanasana, padangusthasana, padahastasana, ardha-uttanasana: names of their own, and other legs, trunks and arms.
  - bitilasana and marjaryasana: the same arms and legs, but two asanas, and the opposite spine is the whole point. There is no tabletop.
  - marichyasana B and D: A and C with the other leg in half lotus. Every bone differs, between the two as well.
  - samasthiti and tadasana: feet together and feet apart, so all limbs differ by 3 to 9 degrees. The file would be 4 lines shorter.
  - matsyasana-straight-legs: a form of matsyasana, but it shares the pelvis and the spine only, and the file would be 6 lines shorter.
  - handstand and forearm stand, lotus, sukhasana and agnistambhasana: alike in the file, but asanas of their own.
- Files: those four pose files, `tests/library/variations.test.ts`, the rule in `docs/AUTHORING.md`, tests of the Studio.
- Proof: content hash, skeleton and picture of all bundled poses are the same as before; `tests/library/variations.test.ts` holds the list;
  the Studio lists each of the four beside its base (`apps/studio/src/engine/variations.test.ts`).
- Known: "Make my own" of one of the four makes a variation of its base, so in the editor "the original" is the base, Warrior II for Reverse
  Warrior. The trail still names Reverse Warrior.
- Depends on: E3-12, E6-11. Size: M.

## E6-15 The Primary Series sheet is right
- Goal: the bundled Ashtanga Primary sheet has the order of the reference, contains every Primary pose the
  library has, and its Surya Namaskara A and B sections equal the standalone sheets.
- Why: 11 existing poses are missing from it (parivrtta-trikonasana, parivrtta-parsvakonasana,
  prasarita-padottanasana-b and -d, utthita-hasta-padangusthasana and -b,
  ardha-baddha-padma-paschimottanasana, triang-mukha-eka-pada-paschimottanasana, marichyasana-b and -d,
  kurmasana); Surya Namaskara B has two different versions, and neither is right: the reference has 17
  counts, with a full vinyasa between the right and the left warrior, and "head up" on count 15; the hatha
  beginner sheet claims "around thirty minutes" for 142 breaths.
- Files: the 4 bundled sheet files, `tests/library/sheets.test.ts` and `tests/library/primary-series.ts` (new, the reference as
  data), the figure counts in `tests/library/integrity.test.ts` and `tests/render/sheet-scale.test.ts`, `docs/library/references.md`.
- Steps: correct the standalone Surya Namaskara B first, from the count table in
  `docs/library/references.md`. The test asserts that the two Surya sections are step for step equal to the
  standalone sheets, and that each section copied from another sheet says so in `derivedFrom`.
- Decided, the rounds: `repeat` is 5 for A and 3 for B, in the standalone sheets and in the Primary sheet. A copied section equals its
  original in everything but `derivedFrom`.
- Decided, the hash in `derivedFrom`: the format requires one, and it names the content at the time of the copy. A pose repaired later
  gives the original another hash; the entry then stays as it is, and no test compares the two. The test compares the steps.
- Decided, the sides: Warrior I and II are single steps, because the reference enters the second side of Warrior I with an exhale and begins Warrior
  II on the left. Both stages of utthita-hasta-padangusthasana are done on the right leg, then both on the left.
  The sheet asks for the right sides; nine poses still have the wrong word in `shows`, so their R and L are swapped on paper until E6-04.
- Decided, the breath of a step is the one the posture is entered on. Child's Pose and Savasana have no count, because the reference gives none.
  "Five times" for navasana and "Three times" for urdhva-dhanurasana are notes: a step has no `repeat`.
- Decided, baddha-konasana: the upright seat held the place of stages A and B until E6-16 drew them. It is the entry, not a held state, so it left the sheet.
- Decided, the hatha sheet: no reference gives its order or a time, so both are our judgment. Its 142 breaths, one of cat and one of cow among them, are 14
  minutes at ten breaths a minute. Now cow and cat are five rounds, the low lunge follows downward dog from the floor, the tree
  comes before the wide stances, and Savasana takes five minutes. With half a minute for each change of figure or side that is about half an hour; the test
  counts it.
- Proof: the test; the printed sheet is looked at.
- Depends on: E3-17, E6-02. Size: S.

## E6-16 The missing Primary postures
- Goal: every posture of the Primary Series exists.
- Why: a teacher cannot print the series without them.
- Files: new pose files, 4 to 5 per run, each run disjoint.
- Steps: list verified in E6-02, forms in `docs/library/references.md`: utthita hasta padangusthasana C
  (hands free; there is no D), ardha baddha padmottanasana, paschimottanasana B and D (sides of the feet,
  wrist held), janu sirsasana B and C, bhujapidasana, supta kurmasana, garbha pindasana, kukkutasana, baddha
  konasana A and B (chin to the floor, head to the toes), upavistha konasana B, supta konasana, the side
  stage of supta padangusthasana, ubhaya padangusthasana, urdhva mukha paschimottanasana, urdhva padmasana,
  pindasana, uttana padasana, baddha padmasana, yoga mudra, utpluthih, ardha sirsasana. A/B/C stages are
  variations (`extends`). Then add them to the sheet of E6-15: `tests/library/sheets.test.ts` fails for every new pose until the
  sheet has it at its place. Paschimottanasana D is done in place of B, so it is no step beside B.
- Done in run 1, in the order of the sheet: utthita-hasta-padangusthasana-c, ardha-baddha-padmottanasana, paschimottanasana-b,
  janu-sirsasana-b and janu-sirsasana-c. The stages are variations: C of the standing balance takes the standing leg from A, B of the
  seated fold all but the arms, B and C of Head-to-Knee all but the bent leg (B also tips the figure 4 degrees, which lifts the seat
  onto the heel). ardha-baddha-padmottanasana is a posture of its own: no bone is the same as in the seated one.
- Done in run 2, in the order of the sheet: bhujapidasana, supta-kurmasana, garbha-pindasana, kukkutasana, baddha-konasana-a and -b. The two
  folds are variations of the upright seat and take the legs from it. The other four stand alone: supta-kurmasana shares only
  the bend of the chest with kurmasana, and the Lotus with the knees drawn up only one knee with padmasana.
- What the body model does not give in run 2: hands have no fingers, so the clasp of supta-kurmasana is two hands that meet. In baddha-konasana-b the
  crown cannot come to the toes, because the feet are too near to the seat; the forehead rests there.
- Done in run 3, the last 13: paschimottanasana-d, upavistha-konasana-b, supta-konasana, supta-padangusthasana-b, ubhaya-padangusthasana,
  urdhva-mukha-paschimottanasana, urdhva-padmasana, pindasana, uttana-padasana, ardha-sirsasana, baddha-padmasana, yoga-mudra and utpluthih. The stages are
  variations: D of the seated fold differs in the arms, B of the wide fold keeps the legs and tips the whole figure back, the side stage of
  the reclining toe pose keeps the shins, the half headstand the feet, and yoga-mudra has the Lotus of baddha-padmasana. The sheet has the whole
  series now, and the test compares it with the whole reference.
- What the body model does not give in run 3: without fingers a held toe or wrist is a hand that touches it.
- Open: in garbha-pindasana and kukkutasana (run 2) the right foot lies 0.02 to 0.03 behind the front of the thighs and not on it.
  E6-20 tried it: with the foot on the thigh the arm passes behind that foot instead of in front of it, so the figures stay as they are.
- Proof: per pose as E6-07; the Primary sheet contains every posture of the reference list, D of paschimottanasana excepted.
- Depends on: E6-14, E6-15. Size: L, one session per 4 to 5 poses.

## E6-17 Common Hatha and Vinyasa postures
- Goal: the postures a general class needs and the library lacks.
- Files: new pose files, 4 to 5 per run.
- Steps: list verified in E6-02, forms in `docs/library/references.md`: parsva balasana (thread the needle,
  prone), sucirandhrasana (supine figure four; some sources use this name for the former), jathara
  parivartanasana, ardha salabhasana, baddha virabhadrasana, ardha hanumanasana, siddhasana, adho mukha
  virasana, parsva sukhasana, supta gomukhasana,
  urdhva prasarita padasana, anantasana, baddha parsvakonasana, svarga dvijasana, lolasana,
  krounchasana, eka pada koundinyasana I, salamba sirsasana II, dwi pada viparita dandasana. Later,
  not in this epic: mayurasana, pasasana, akarna dhanurasana, maha mudra, simhasana, yoganidrasana, visvamitrasana, vrschikasana.
- Done, first run (2026-12-26), five that stand alone: parsva balasana, sucirandhrasana, jathara parivartanasana, siddhasana and
  ardha salabhasana.
- Done, second run (2026-12-26), five that stand alone: ardha hanumanasana, urdhva prasarita padasana, anantasana, svarga dvijasana and
  lolasana. None is a variation: each differs from its nearest pose (hanumanasana, viparita-karani, supta-padangusthasana,
  utthita-hasta-padangusthasana-b, bakasana) in what is on the floor or in both arms.
- Done, third run (2026-12-26), the last four that stand alone: krounchasana, eka pada koundinyasana I, dwi pada viparita dandasana and
  supta gomukhasana. The last one has a source now: My Yoga Zone describes it with a photo, and a second photo by another
  author shows the same form.
- Done, fourth and last run (2026-12-26). **With it the ticket is done.** Five are variations by the rule of E6-14, one is whole:

  | Pose | Written as | Lines | Reason |
  |---|---|---|---|
  | `baddha-virabhadrasana` | variation of `virabhadrasana-a` | 56 to 47 | the legs of Warrior I to the degree, other trunk and arms |
  | `baddha-utthita-parsvakonasana` | variation of `utthita-parsvakonasana` | 55 to 45 | the bound form of the same stance: pelvis and legs are the same |
  | `parsva-sukhasana` | variation of `sukhasana` | 53 to 40 | a source calls it a variation; seat and legs are the same |
  | `salamba-sirsasana-ii` | variation of `sirsasana` | 48 to 36 | the second headstand of one asana: trunk, head and legs are the same, the arms differ |
  | `ardha-salabhasana-b` | variation of `ardha-salabhasana` | 55 to 41 | form B: pelvis and legs are the same |
  | `adho-mukha-virasana` | whole | 57 | no limb is the same as in virasana (feet beside the hips) or balasana (knees nearly together) |
- Decided: the opposite arm and leg of ardha salabhasana is a pose, `ardha-salabhasana-b`, because Yogapedia has it as a form of its own.
- Decided: the bound side angle has its long name, `baddha-utthita-parsvakonasana`. Three of the four pages read use it, and with the short
  one the search would answer "Parshvakonasana" with the bound form.
- Decided: "Adho Mukha" alone is the beginning of three names, so any order is right; the shortest comes first. The test asks for "Adho-Mukha-Svan".
- Found by the way, and done: the 1,000 small drags in `tests/edit/drag.test.ts` picked their poses by the size of the library. With 134 they reached
  a mistake that was there before: in urdhva-mukha-svanasana, `wristL` pulled 6 cm down and back was said to bend the left wrist to 83.6 degrees, 3.6
  beyond its range. The pull was right and lint was wrong: its search missed the hand bent back. The drags now take two landmarks of every pose.
- Corrected, the search: among equal finds, a text that ends with another stage than the query comes later. "Sage Koundinya I" finds I first.
- Decided, the names: Wikipedia uses Sucirandhrasana and Eye of the Needle for both needle postures. Here both names belong to the supine one
  alone, and the kneeling one is Parsva Balasana, Thread the Needle.
- What the body model does not give: in siddhasana the feet have no toes to tuck between calf and thigh. In jathara parivartanasana the trunk turns about 45 degrees between hips and ribs and the shoulder blades
  give the rest, so the hips stand upright on their left side with both shoulders on the floor.
  In anantasana the arm is too short for the toe of an upright leg, so the leg leans 13 degrees toward the head. In svarga dvijasana the
  pelvis tilts and the spine bends for the arm to come under the thigh.
  In eka pada koundinyasana I the thigh lies at 0.62 of the way from shoulder to elbow; in eka-pada-koundinyasana and parsva-bakasana the leg
  is at the elbow. Higher up, the thigh would go through the belly, which does not give way in the model, or the hips would rise further. They are
  already higher than the shoulders, a little more than in the photo of Yoga Journal.
- Decided: eka pada koundinyasana I has the id `eka-pada-koundinyasana-i`, and II keeps `eka-pada-koundinyasana`, so that no sheet changes. Names, aliases and a
  test of the search tell the two apart.
- Decided: anantasana lies on its right side, so `shows: right` has the left leg lifted. Yoga Journal begins with that side, and vasisthasana is named the same way.
- Decided: a pose has no `drishti` when no source gives a gaze or the format has no word for it. That is so for all of the second and third run, and of the fourth for
  baddha virabhadrasana (the floor), adho mukha virasana, salamba sirsasana II and ardha salabhasana B.
- Corrected: the test of the budget of a sheet file held one with every bundled asana. At 119 it is 250.5 KB, over the 250 KB of a stored short link,
  and the library goes on growing. It holds the 100 longest now, like the test of the links. The budget is the same.
- Proof: per pose as E6-07.
- Depends on: E6-14. Size: L, one session per 4 to 5 poses.

## E6-18 Old drawings stay available
- Goal: every published version of a library pose can be fetched by its hash.
- Why: a teacher's sheet pins the exact drawing it was made with. When E6 corrects a pose, old sheets keep
  the old drawing until the teacher accepts the new one.
- Files: `packages/library/revisions/` (new: one file for each version, named by its hash, and `index.json`),
  `packages/library/src/revisions.ts` and `node.ts` (new, the entries `/revisions` and `/node`) with their test, `scripts/revisions.ts`
  (new), `tests/library/revisions.test.ts` and `tests/scripts/revisions.test.ts` (new); `canonicalPose` in the public list of
  the engine; `apps/studio/vite-plugin-library.ts`, `vite.config.ts`, `public/revisions/404.html` (new) and the tests of the build;
  `scripts/check-packages.ts`, `consumer.ts` and `release.ts`.
- Steps: `npm run revisions:update` records the current version of every pose. `getRevision(hash)` in
  `@franzenzenhofer/asanakit-library/node` gives its text in Node; the Studio serves the same file at `/` and `revisionPath(hash)`.
- Decided: **a command records, no build does** (corrected). A build also runs on a machine with a half-finished pose. The command is
  run by whoever commits a changed pose, like `golden:update`, and `tests/library/revisions.test.ts` fails when a pose is not
  recorded. No test writes.
- Decided: **published means on `main`.** What is released and deployed comes from there, and at the time of a commit nobody can know
  which commit that will be. After the command the folder holds the versions on `origin/main` and the poses as they are now, and nothing
  else. So a draft recorded on a branch goes by itself at the next run, and after a rebase the command is run again. It stops when a
  version that is on `main` is missing or changed in the tree.
- Decided: **a file is the canonical form of the whole pose**, section 12 of the spec: the text the hash is made of. JSON is YAML, so
  `parsePose` reads it like any other. The SHA-256 of the file is its name, so anybody can check it without asanakit. How the
  serializer writes YAML may change, and no version has to be written again. History (`review`, `by`, `updated`, `derivedFrom`) and `x-`
  keys are no content and not in it.
- Decided: **a variation is recorded written out.** It has the hash of its whole pose, so its version needs no base and keeps its
  drawing when the base changes. The variation of a teacher names its base by a hash too, and finds that one here.
- Decided: **when the format changes, every version is converted** in the same commit, by a throwaway script that reads them, converts them
  and writes them with `writeRevisions`. `asanakit: 3` is part of what is hashed, so all of them get new hashes and names. No list
  leads from the old hashes to the new ones, and none is needed: a pin stands in a document, a document of another version is refused
  as a whole, and so no old pin ever reaches the new folder. A teacher who wants to take a sheet along packs it in `full` (E7-09) with the last
  release that reads it. Then it carries its drawings and needs no pin. Until that commit is on `main` the command refuses to run,
  because it misses the old versions.
- Decided: **within one format version no hash may change.** A change that gives an existing document another hash, such as another
  default, needs a new version number. The test reads every version with the present reader and compares the hash.
- Decided: **an unknown hash is an error, never the present version.** On the site it is a real 404: the folder has a `404.html` of
  its own, because Cloudflare Pages answers with the page of the app otherwise. The Studio fetches one version when a sheet asks for it.
  The page and its service worker carry none.
- Size, measured with the 108 poses of 2026-12-26 (1 KB is 1,000 bytes): one version is a file of 1.6 KB (0.75 KB with
  gzip) and 0.1 KB in the index. The 108 first ones add 46 KB to the packed npm package (75 to 121 KB) and 186 KB unpacked. The site holds 174 KB more, the
  page loads 0 KB more, and an old drawing is one request of 1.6 KB. 1,000 more versions would add about 450 KB packed (estimated from
  poses with changed angles), 1,700 KB unpacked, and 1,000 files or 1,600 KB to the site, which may hold 20,000 files on the free plan
  (https://developers.cloudflare.com/pages/platform/limits/).
- The first run records the library as it is at that commit; nothing older is brought in.
- Proof: test: every hash in the index resolves to a document with that hash; the test fails when a file in
  the folder is changed or deleted (it compares with the committed index), and when a pose is not recorded as it is.
- Depends on: E3-17. Size: M. Must land before the first fix ticket (E6-07) is released to users.

## E6-19 Search that understands Sanskrit spellings
- Goal: `searchPoses(query, poses)` in the engine, best find first; `Vīrabhadrāsana`, `virabhadrasana` and `warrior 2`
  find the same pose; `shavasana` finds Śavāsana.
- Why: the search compared text without its accents, so `shavasana` and `vrikshasana` found nothing.
- Files: `packages/engine/src/search/` (new), `tests/library/search.test.ts` (new), and in the Studio `state/library.ts`,
  the library page and the pose picker, which use it for own poses too.
- Steps: lower case, Unicode decomposition, combining marks removed, hyphens and spaces unified; one rule folds the
  usual spellings of a sound on both sides; Roman and Arabic numbers and the stage letters A to D are equal. The
  rules and the order are in `docs/concept/studio.md`, section 10. No list per pose: a missing other name is an alias (E6-05).
- Proof: table test with at least 40 spellings; every pose is found first by its own id, name and Sanskrit name.
- Depends on: E3-06. Size: S.

## E6-20 Sign-off
- Goal: every pose has `review: { status: reviewed, reference, date }`, and one contact sheet per family is
  stored with the release notes.
- Why: "reviewed" must be a fact in the data, not a memory.
- Files: all pose files (`review`), `docs/library/review-2026-12.md`.
- Steps: every line left in `E6-lint-findings.md` is a warning by the severity of an authored angle, or the pose is repaired.
  A leg in Lotus is 30 degrees beyond the range of the hip (E6-07), which would then be an error: decide here how lint says it.
  Then `severityOf` in `packages/engine/src/anatomy/aimed-check.ts` goes, so that an aimed joint far outside its range is an
  error like an authored one. The lead looks at every family sheet. A yoga teacher's approval of the family sheets is the
  owner's call and is not part of this ticket.
- Decided, severity: an aimed joint is judged like an authored one, a warning outside its range and an error more than 10 degrees outside.
  `severityOf` is gone.
- Decided, Lotus: a thigh turned out further than 75 degrees over a knee folded by 90 or more has a finding of its own, `leg-turned-out`
  (`anatomy/folded-leg.ts`). It is a warning up to 115 degrees and an error beyond. The knee of the rig does not give sideways, so the hip shows the whole turn that a
  body shares between hip, knee and ankle. The rule asks for the angle of the knee and never for the name of a pose. `E6-lint-findings.md` has the reasons.
- Decided, rounding: a movement that a joint does not have is no finding up to one degree. This is in lint and not in the change from a
  direction to angles, because that change must not move the figure, and one body must get one verdict however it is written.
- Decided, review: a pose whose references entry has an inference, or something not confirmed, says so in its `review.reference`. `review` counts for no hash, and
  no copy or variation takes it along.
- Result: 153 of 153 poses have a review and no error in lint; 16 have the warning of the folded leg. 23 of the 24 poses that had no review are
  redrawn, and the free hand of Half Bound Lotus Forward Fold lies on its palm. No claim in `expect` changed.
  The family sheets are in `docs/library/families/`, written by `npm run gallery`. What stays open is in `docs/library/review-2026-12.md`.
- After the outside review of 2026-12-26 (21 findings): what lies on the floor is judged by the surface of the body (`core/floor.ts`), with one tolerance of
  0.02 for `contact` and `onFloor`; 63 of 153 poses failed that at first. A straight knee turns less than a bent one (`ROM.shinL.twist.straight`). A turned palm, foot or
  head makes a figure lopsided. 79 figures are redrawn. 20 findings were true. The one about the gaze of the sun salutations was half true: the outline does give
  the navel throughout, and the count of sun B gives the thumbs at count 7.
- Decided, gaze at the toes: with one leg straight and one folded, the toes of the straight leg are meant, whichever foot is higher (`render/gaze.ts`).
- Decided, sheet: the ten breaths with the head lifted are a pose, `sirsasana-head-lifted`; the rolls of Garbha Pindasana are a note on its step.
- Proof: `tests/library/review.test.ts`: no pose without `review`, and none that claims more than `references.md`; `tests/library/examples.test.ts` for the family sheets; lint clean; `npm run verify`.
- Depends on: E6-13, E6-16, E6-17. Size: S.
