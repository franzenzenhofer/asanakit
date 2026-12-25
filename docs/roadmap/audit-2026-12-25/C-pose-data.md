# C - Pose and sequence data audit (2026-12-25, read-only)

Coverage: all 121 `.pose.yaml` and all 4 `.seq.yaml` read (compact dump of every file), plus the agent definition.
Scripts (all in `/private/tmp/claude-501/s/059901273825/scratchpad/`): `pose-stats.mts` (statistics, run with `npx tsx`),
`dump-poses.mjs` (dump), `dup.mts` (metadata vs sequence redundancy), `twist.mts`, `grips.mts` (geometry), `strict.mts`
(unknown keys). Pose list: `pose-list.txt`. Visual proof: `suspects.png`. All paths below are relative to
`/Users/franzenzenhofer/dev/asanakit`.

## Summary
1. 121 poses (108 yoga, 13 surf), 4 sequences; `lint` says `121/121 poses sound (17 with warnings)`, 0 errors.
2. "Sound" does not mean right: many seated poses are side-view drawings that are wrong in 3D (Lotus is a kneel, Bound Angle has knees up, Marichyasana C/D have 0 deg twist).
3. No pose records which side it shows; `side: both` labels the authored version "left" although several are authored on the right side.
4. `primary.seq.yaml` (37 unique poses) omits 8 poses that exist and are tagged `primary-series`, and its Surya Namaskara B differs from `surya-namaskara-b.seq.yaml`.
5. 61 of 108 yoga poses are in no sequence.
6. Unknown YAML keys are silently dropped (`drishit:`, `root.pich:` parse fine) - fatal for a 30-year format.
7. Surf is not only poses + surfboard: there is also a `wave` prop, surf families in the editor, `discipline` required in the schema and in many test fixtures.
8. SSOT breaks: folder contradicts `family` in 49 of 108; `name` == `english` in 52 of 108; tags repeat family (106) and sequence membership.
9. No field for side, variation base, counterpose, contraindication, modification, synonym, translation; `annotations`, `physics`, `source` are used 0 times.
10. Ashtanga Primary is incomplete: about 20 postures/variants missing from the library.

## Inventory
- Files (find): surf 13; yoga/ashtanga 37 + 1 sequence; standing 21; seated 17; backbends 10; restorative 7; arm-balances 6; core 6; inversions 4; yoga/sequences 3. 5,310 lines of pose YAML.
- Yoga `family` (108): standing 30, seated 20, backbend 13, inversion 9, twist 8, core 7, restorative 7, arm-balance 6, forward-fold 3, supine 2, transition 2, arm-support 1.
- Yoga difficulty: 1:21, 2:28, 3:37, 4:14, 5:8.
- Sequences: `ashtanga-primary` 5 sections / 50 steps / 37 unique / 10 `side: both` / 60 rendered / 267 breaths; `hatha-beginner` 3 / 18 / 18 / 7 / 25 / 142; `surya-namaskara-a` 1 / 11 / 7 / 0 / 11 / 15; `surya-namaskara-b` 1 / 14 / 8 / 1 / 15 / 19.
- Steps carry: `pose`, `breath`, `count`, `side`, `note` (1 use: savasana "Rest."), `label` (0 uses). No vinyasa count, no transition, no duration (`src/model/schema.ts`, `stepSchema`).
- All pose references resolve (0 unresolved in all 4).
- Loaders: `src/library/index.ts` (Node), `editor/vite-plugin-poses.ts` (ships raw YAML to the app).
- Full list of all 121 ids (id | name | sanskrit | english | family | difficulty) is at the end of this file.

### Lint result
`npx tsx src/cli/index.ts lint`: 121 poses, 0 errors, 104 `ok`, 17 `warn` (every other pose in the list below is `ok`):
- cervical bend: vasisthasana 86, halasana 90, salamba-sarvangasana 90, bhujangasana 80, bitilasana 87, dhanurasana 80, marjaryasana 88 (degrees)
- cervical bend past 90: karnapidasana 120 forward, matsyasana 120 back
- cervical rotation: utthita-parsvakonasana 80, utthita-trikonasana 80, virabhadrasana-b 80, ardha-chandrasana 80, parighasana 80, parivrtta-parsvakonasana 74, parivrtta-trikonasana 76, viparita-virabhadrasana 80
Lint checks only: knee/elbow hinge range, neck, below-ground, contact-on-ground (`src/anatomy/validate.ts:19-28,243-251`). No hip/shoulder/spine range, no self-intersection, no grip, no identity check.

### Metadata fill (yoga /108, raw YAML)
- 108: sanskrit, english, difficulty, description, tags, breath, drishti, cues, contact, camera, muscles, props, family.
- 0: annotations, physics, source. Surf has no sanskrit, breath, drishti; aerial has no contact.
- Camera: side 82, front 20, three-quarter 16, top 3 (all 121). Props: mat 108, wave 13, surfboard 13, wall 1. No block, strap or ground anywhere.
- Breath (yoga): exhale 49, free 34, inhale 25.

## Findings

1. **Poses that are not the named posture** (proof: `grips.mts`, solver landmarks, and `suspects.png` rendered at azimuth 35 / elevation 20; figure height about 1.0). Sure.
   - `poses/yoga/ashtanga/padmasana.pose.yaml`: thighs straight forward, shins folded straight back, ankles under the hips; ankle to opposite knee 0.30. It is a kneel, not Lotus.
   - `ashtanga/baddha-konasana.pose.yaml`: knees 0.22 above the floor and only hip width apart (x +-0.085); toes 0.17 apart. Not Bound Angle.
   - `ashtanga/upavistha-konasana.pose.yaml`: legs parallel at hip width (not wide); left thigh elevation 8 vs right 0 is a trick to show the far leg.
   - `ashtanga/janu-sirsasana-a.pose.yaml`: bent knee stands upright (y 0.24) instead of lying out to the side; it looks like Marichyasana A.
   - `ashtanga/marichyasana-c.pose.yaml`, `seated/marichyasana-d.pose.yaml`: twist poses with 0 deg shoulder-vs-hip rotation (`spine: azimuth 180` without `twist`); C hands 0.53 apart. `seated/supta-matsyendrasana.pose.yaml` also 0 deg (my inference: pelvis should be turned).
   - `ashtanga/balasana.pose.yaml`: hips 0.16 above the heels although the description says they sit on them.
   - my inference (authoring, not geometry): `ashtanga/setu-bandhasana.pose.yaml` is a knees-bent bridge on the crown, not the Ashtanga form (heels together, feet turned out, legs much straighter).
   - Grips described but open (hand-to-foot distance): utthita-trikonasana 0.17, utthita-hasta-padangusthasana 0.19, -b 0.14, ananda-balasana 0.18, ustrasana 0.18, natarajasana 0.15, upavistha 0.16; malasana palms 0.17 apart.
   - Cause (my inference): 82 of 121 poses default to the side camera and were authored to look right there. This violates "one 3D core, no view hacks" (`CLAUDE.md`).
   - Only 12 poses were rendered; a full visual review of all 108 is **not checked** and must be done (ticket T8).

2. **Side is undefined.** `src/model/steps.ts` (`expandStep`): `['left','right']`, authored = "left", mirrored = "right". No pose field says which side is authored. Right-side authored: marichyasana-a/c (right knee up), janu-sirsasana-a, triang-mukha, ardha-baddha-padma (right leg folded), utthita-hasta-padangusthasana (right leg lifted). Left-side authored: trikonasana, anjaneyasana, parsvottanasana. So printed "left/right" is wrong for part of the library, and Ashtanga's "right side first" cannot be expressed. Sure.

3. **Sequences contradict each other and the tags.** `poses/yoga/ashtanga/primary.seq.yaml`:
   - Surya A is a verbatim copy (11 steps) of `sequences/surya-namaskara-a.seq.yaml`.
   - Surya B (8 steps) differs from `surya-namaskara-b.seq.yaml` (14 steps): no start samasthiti, no forward folds, goes utkatasana -> chaturanga.
   - Both B versions do warrior `side: both` without the vinyasa between right and left side (from memory of the Mysore count, not looked up).
   - Tagged `primary-series` but not in the sequence (8): ardha-baddha-padma-paschimottanasana, kurmasana, marichyasana-b, marichyasana-d, triang-mukha-eka-pada-paschimottanasana, prasarita-padottanasana-b, -d, utthita-hasta-padangusthasana-b. Also absent although in the library: parivrtta-trikonasana, parivrtta-parsvakonasana, utthita-hasta-padangusthasana.
   - Finishing includes balasana (from memory: not part of the traditional closing).
   Sequences cannot include other sequences, so copying is the only way. Sure.

4. **Unused poses** (61 of 108 yoga in no sequence): all 6 arm balances, all inversions except adho-mukha-svanasana/sirsasana/sarvangasana/halasana/karnapidasana, most backbends, most seated. Full list: run `pose-stats.mts`. Not a defect in itself; there is just one general Hatha flow.

5. **`hatha-beginner.seq.yaml` says "Around thirty minutes at five breaths per posture"**: 142 breaths, about 12 to 14 minutes at 5 to 6 s per breath. Sure (count), duration assumption mine.

6. **Silent data loss.** `poseSchema`, `figureSchema`, `root`, `stepSchema` use `z.object`, which strips unknown keys. `strict.mts`: `drishit: typo`, `figure.wrold`, `root.pich` all accepted and discarded. Against fail-fast and a forever format. Sure.

7. **Folder vs family.** 49 of 108 yoga poses: folder name does not match `family` (all 37 in `ashtanga/`, which is a tradition not a family; 5 twists in `seated/`; 3 twists and 2 forward folds in `standing/`; 2 transitions in `backbends/`). Family list is also hardcoded in `editor/app/editor/meta-panel.tsx:5` (includes riding, paddling, waiting; lacks arm-support, supine). Schema allows any string. Sure.

8. **Redundant metadata.** `name` == `english` in 52 of 108; in the other 56 `english` is mostly the literal form ("Fierce Pose") and `name` the common one, so the two fields have no defined meaning. 106 of 108 repeat the family as a tag. Tags encode sequence membership (`primary-series` 24 tags vs 37 in the sequence; `surya-namaskara-b` 3 vs 8). 9 descriptions say "Held five breaths" (step data). Step `breath` differs from pose `breath` in 10/50, 3/18, 1/11, 1/14 steps. Sure.

9. **Vocabulary.** `drishti` is a free string (`schema.ts:243`) with non-standard spellings: nasagrai (60), padhayoragrai (10), hastagrai (10), broomadhya (4), angustha-ma-dyai (3), nabi-chakra (4), parsva (7), urdhva (10). IAST: nāsāgra, pādayorāgra, hastāgra, bhrūmadhya, aṅguṣṭha madhya, nābhi, pārśva, ūrdhva. 53 distinct tags, 14 used once or twice by 1 to 2 poses (split, lateral, neck, advanced, cooling ...). Muscle ids are a closed enum (19), consistent. Sure.

10. **Muscle contradictions.** 27 entries where a muscle is both `engaged` and `stretched` (obliques in twists is legitimate side-specific; the data has no left/right for muscles, so it cannot say which). Full list in `pose-stats.mts` output. Sure.

11. **Sanskrit and names.** Diacritics are NFC and consistent; no duplicate sanskrit/name; every id matches its file name. 16 ids are not the plain transliteration of the sanskrit: c written as ch (marichyasana, paschimottanasana, chandra, chaturanga), sh/ri (uttana-shishosana, utthan-pristhasana, ashtanga) - acceptable as a rule if written down; `forearm-plank` and `high-lunge` are English ids. Name error: `arm-balances/eka-pada-koundinyasana.pose.yaml` `name: Eight-Limbed Sage Pose II` (Kaundinya is not "eight-limbed"; mixed up with Astavakra). "Bridge" vs "Bridge Pose" are two different poses with near-identical names. Official-style names like "Pose Dedicated to the Sage Marichi A" overflow cards (visible in `suspects.png`). Sure.

12. **Figure data shape.** 111 poses use only `world`, 10 use `world` + `joints`, 0 only joints. 1,807 world entries. 703 L/R world pairs, of which 456 are exact mirrors (about 25% of all entries are derivable). `mirror: true`: 0. `thorax` authored once (matsyasana), so backbends never use the two-part trunk that AUTHORING.md says exists for them. `grounded: true` written 121 times although it is the default (false only for aerial). `- type: mat` repeated 108 times. `samasthiti` sets `handL` but no `handR` (asymmetric by mistake). `world` entries override parents, so no pose can be derived from another by changing one parent. Sure.

13. **Near-duplicates / `extends` candidates.** Whole figure within 20 deg: only samasthiti~tadasana (9 deg; keep as one posture + variation). Legs and trunk identical, arms differ: prasarita A/B/C/D (4 files), chaturanga~forearm-plank. Legs identical: forward folds (uttanasana, ardha-, padangusthasana, padahastasana, urdhva-hastasana), inversions (sirsasana, sarvangasana, handstand, pincha), cat/cow/tabletop, marichyasana B/D and A/C, virabhadrasana-b~viparita. No stored left/right duplicates (good). About 25 files could be base + override.

14. **Surf inventory (E1).**
    - Data: `poses/surf/` 13 files: aerial, bottom-turn, cross-step, cutback, duck-dive, layback, lineup-sit, noseride, paddling, pop-up, takeoff, top-turn, tube-stance.
    - Non-surf files that reference a surf pose **id**: `tests/integration/all-formats.test.ts:25-34` (8 ids), `scripts/gallery.ts:101`, `examples/surf.svg` (and `surf.png`).
    - Surf concept (`surf`, `surfboard`, `wave`, surf families): `CLAUDE.md:5`, `README.md:3,22,79,99-101`, `package.json:4,7`, `docs/AUTHORING.md:246`, `editor/public/llms.txt`, `editor/app/editor/meta-panel.tsx:5,39`, `editor/app/editor/props-panel.tsx:53,58,77,188`, `editor/app/library/library-page.tsx:10`, `src/model/schema.ts:208,219,237`, `src/render/props.ts`, `src/props/geometry.ts`, `src/three/props.ts`, `src/three/scene.ts:34`, `src/cli/index.ts:19`, `src/cli/commands/info.ts:19`, `scripts/gallery.ts:97-99`, tests `anatomy/rom`, `library/integrity` (asserts >=120 poses and >=13 surf), `library/library`, `model/pose`, `props/geometry`, `render/svg`.
    - `discipline` also in `editor/app/library/pose-detail.tsx:73`, `editor/app/state/{doc,serialize,actions,library}.ts`, and inline fixtures of about 14 test files.
    - "surf" hits in `canvas3d.tsx`, `editor-page.tsx`, `app-shell.tsx`, `settle.ts` are only the word "surface".

15. **Doc drift.** `editor/public/llms.txt` says 20-bone rig; `asanakit vocab` lists 21. It also hardcodes "121-pose".

### Canon coverage (from memory, not looked up; reference books: Pattabhi Jois, Yoga Mala; Iyengar, Light on Yoga)
Present: all Surya A and B positions; standing padangusthasana, padahastasana, trikonasana (+parivrtta), parsvakonasana (+parivrtta), prasarita A-D, parsvottanasana, utthita hasta (2 files), utkatasana, virabhadrasana A/B; seated dandasana, paschimottanasana (one), purvottanasana, ardha baddha padma, triang mukha, janu A, marichyasana A-D, navasana, kurmasana, baddha konasana, upavistha, supta padangusthasana, setu bandhasana; finishing urdhva dhanurasana, sarvangasana, halasana, karnapidasana, matsyasana, sirsasana, padmasana.

Missing, **P1 - Ashtanga Primary** (a teacher cannot print the series without these):
Utthita Hasta Padangusthasana remaining stages (C, D); Ardha Baddha Padmottanasana; Paschimattanasana B, C (D); Janu Sirsasana B, C; Bhujapidasana; Supta Kurmasana; Garbha Pindasana; Kukkutasana; Baddha Konasana B; Upavistha Konasana B; Supta Konasana; Supta Padangusthasana side stage; Ubhaya Padangusthasana; Urdhva Mukha Paschimottanasana; Urdhva Padmasana; Pindasana; Uttana Padasana; Baddha Padmasana / Yoga Mudra; Utpluthih (Tolasana).

Missing, **P2 - common Hatha/Vinyasa**:
Parsva Balasana (thread the needle); Sucirandhrasana (reclined figure four); Jathara Parivartanasana; Ardha Salabhasana (opposite arm/leg); Baddha Virabhadrasana (humble warrior); Ardha Hanumanasana; Siddhasana; Adho Mukha Virasana; Parsva Sukhasana; Supta Gomukhasana; Urdhva Prasarita Padasana (leg raises); Anantasana; Baddha Parsvakonasana; Svarga Dvijasana; Lolasana; Krounchasana; Eka Pada Koundinyasana I; Salamba Sirsasana II; Dwi Pada Viparita Dandasana.

Missing, **P3 - advanced**: Mayurasana; Pasasana; Akarna Dhanurasana; Maha Mudra; Simhasana; Yoganidrasana; Visvamitrasana; Vrschikasana.

### What a teacher needs per pose and the data lacks
In rough priority: `sides` (symmetric | asymmetric, authored side); `variationOf`/`extends` (A/B/C, easier, with prop); `synonyms` + Devanagari + translations (`names: {sa, en, de, aliases}`); `level` with stated meaning (difficulty 1-5 has none); `counterposes` (pose ids); `contraindications`/cautions; `modifications` with props (block, strap, blanket - 0 poses use block or strap today); typical hold in breaths; vinyasa number and entry/exit (Ashtanga count) on the sequence step; `references` (book, plate) and `reviewedAgainst`/review status; muscle side (L/R); alignment annotations (0 poses use them). Recommendation: keep the pose file about the body and its names; duration and vinyasa belong to the step.

### Kinesiologist agent (`.claude/agents/asana-kinesiologist.md`)
Good: severity scale, paste-ready fixes, clinical joint table, references to Light on Yoga. Not good enough to drive a library review:
- Scope in the description is UI language, mobile design, visual language; pose data is one line. Three roles dilute it; the 375x667 / 44 px part is irrelevant for pose review.
- No protocol: does not say to render each pose from front, side and three-quarter and look, which is the only thing that would have caught finding 1.
- Vocabulary covers flex/abduct/twist only; 1,807 authored values are `world` azimuth/elevation, which it never mentions.
- Names no authoritative reference per tradition, no per-pose checklist (contacts, grips, twist, knee spread, side, drishti, breath, names, muscles), no batch size, no output record, so progress cannot be tracked or resumed.
- "Return findings only, silence is the compliment": for a library review an explicit `pass` per pose is required.
- Its table puts pronation on wrist/hand and says forearm has none, while `docs/AUTHORING.md:90` defines pronation on `forearmL`. One must change.
Change: split into `ui-language-reviewer` and `pose-reviewer`; the latter gets the protocol, references, checklist and a fixed result line per pose.

## Ticket proposals
Sizes: S < 1 h, M one session, L must be run as one ticket per batch.

1. **Strict schemas (E3, S).** Goal: unknown keys are errors. Files: `src/model/schema.ts`, `src/model/sheet.ts`, `tests/model/pose.test.ts`. Steps: failing test with `drishit`, switch to `z.strictObject` (pose, figure, root, step, section, sequence, sheet, props, annotations). Proof: test + `lint` clean. Note: do together with the `discipline` removal migration, or old files break.
2. **Remove surf data and tests (E1, M).** Delete `poses/surf/`, `examples/surf.*`, surf parts of `all-formats.test.ts`, `gallery.ts`, fix `integrity.test.ts` counts (assert exact ids from a manifest or >=108). Proof: verify + `lint` shows 108.
3. **Remove `surfboard` and `wave` props and surf wording (E1, M).** Files: finding 14 list (src, editor, docs, package.json). Proof: `grep -rniE "surfboard|\bwave\b|discipline: surf" src editor tests docs` = 0 (allow "cat-cow wave" in pose text). Depends on 2.
4. **Remove `discipline` (E1/E3, M).** Schema, CLI filter, editor state/library/meta panel, 108 pose files (scripted), test fixtures; loader strips it from v2 files in the migration. Proof: verify; v2 file with `discipline` still loads. Depends on 2, 3.
5. **Closed vocabularies in one module (E3/E6, M).** `family`, `drishti`, tags as enums in `src/model/vocabulary.ts`; editor imports them (delete `FAMILIES`); fix spellings; drop tags that repeat family or sequence membership. Proof: test that rejects unknown value; `asanakit vocab` prints them.
6. **One name record (E3, M).** `name` (common English), `sanskrit`, `translation` (literal), `aliases`; drop `english`; fix the Koundinya name; write the id transliteration rule into AUTHORING. Proof: integrity test: no field equals another.
7. **Folders follow family (E6, S).** Flatten to `poses/yoga/<family>/` (or flat `poses/yoga/`); move sequences to `sequences/`. Proof: integrity test folder == family. Parallel-safe only before the content tickets.
8. **Geometry assertions per pose (E5/E6, M).** Optional `expect:` block (grips: pairs that touch; knee spread; twist degrees; feet together) checked by `lint`. Add failing expectations for the poses in finding 1. Proof: lint errors on today's padmasana. Do before T9-T11.
9. **Rebuild lotus family and wide/bound seated poses (E6, M).** padmasana, baddha-konasana, upavistha-konasana, janu-sirsasana-a, balasana, setu-bandhasana, samasthiti (handR). Proof: `expect` passes, three-view PNG reviewed. Depends on 8. my inference: true Lotus may need engine work (self-intersection, hip rotation); if so split.
10. **Twists (E6, M).** marichyasana-c/d, supta-matsyendrasana, then ardha-matsyendrasana, bharadvajasana. Use `thorax` twist. Same proof.
11. **Full visual review of all 108 (E6, L).** One ticket per family: render 3 cameras, pass/fail per pose against a named reference, fix YAML; fix the 17 lint warnings or record why. Depends on 8 and the split agent (T12).
12. **Split the reviewer agent (E6, S).** New `.claude/agents/pose-reviewer.md`, slim the old one. Proof: a dry run on 3 poses returns one result line per pose.
13. **Side as data (E3, M).** `sides: symmetric | asymmetric` + `shows: left|right` in the pose; `expandStep` labels from it and orders right first when asked; test for marichyasana-a label. Migration fills values (47 asymmetric by mirror test, minus samasthiti/upavistha after fixes).
14. **Pose variations `extends` (E3, M).** base + partial override of `world`/`joints`, plus `mirrorArms`-style shorthand is not needed: allow one entry to set both sides (e.g. `thigh:`). Apply first to prasarita A-D. Proof: goldens unchanged.
15. **Sequence includes and fixed Primary Series (E3 then E6, M).** A section may reference a sequence; primary includes Surya A and B; B gets the vinyasa between sides; add the 11 existing poses; correct the Hatha duration text. Proof: test that Surya B steps are identical by construction and that every `primary-series` pose is in the sequence (then delete the tag).
16. **Add missing Primary postures (E6, L, batches of 4-5 files).** P1 list. Depends on 8, 14. Then a P2 ticket series.
17. **Teacher fields (E3, M).** synonyms/translations, counterposes (ids validated), cautions, modifications, references, review status; all optional. Proof: schema tests, dangling counterpose id fails.

## Open questions the code cannot answer
1. Which lineage is authoritative for names, forms and the Primary order? Recommended: KPJAYI/Yoga Mala for `ashtanga-primary`, Light on Yoga for names and everything else; record it in `references`.
2. Show the right side by default? Recommended: yes, author every asymmetric pose with the right side first (Ashtanga convention) and mirror for left.
3. Are contraindications shipped? They are health advice. Recommended: optional field, teacher-authored, bundled library ships none until reviewed by a qualified teacher.
4. Who signs off pose correctness? Recommended: agent review plus a yoga teacher's approval of one contact sheet per family.

## Note against PLAN.md
- E0 "golden renders of all yoga poses in every style" will freeze wrong figures. Keep goldens as a refactor guard, but plan the re-bless in E6 (or restrict style goldens to a subset).
- E1 lists surfboard but not the `wave` prop, the editor's surf families, or that `integrity.test.ts` requires >=120 poses.
- E3 should add "strict schema" and "side"; E6 is larger than "review and fix": the lint needs grip/shape assertions first.

## Appendix: all 121 poses (id | name | sanskrit | english | family | difficulty)
- astavakrasana | Eight-Angle Pose | Aṣṭāvakrāsana | Eight-Angle Pose | arm-balance | 5
- bakasana | Crow Pose | Bakāsana | Crow Pose | arm-balance | 4
- eka-pada-koundinyasana | Eight-Limbed Sage Pose II | Eka Pāda Kauṇḍinyāsana | Pose Dedicated to the Sage Kaundinya II | arm-balance | 5
- parsva-bakasana | Side Crow | Pārśva Bakāsana | Side Crow Pose | arm-balance | 5
- tittibhasana | Firefly Pose | Ṭiṭṭibhāsana | Firefly Pose | arm-balance | 5
- vasisthasana | Side Plank | Vasiṣṭhāsana | Side Plank Pose | arm-balance | 4
- adho-mukha-svanasana | Downward-Facing Dog | Adho Mukha Śvānāsana | Downward-Facing Dog | inversion | 2
- ardha-uttanasana | Half Forward Fold | Ardha Uttānāsana | Half Standing Forward Bend | standing | 2
- baddha-konasana | Bound Angle Pose | Baddha Koṇāsana | Bound Angle Pose | seated | 2
- balasana | Child's Pose | Bālāsana | Child's Pose | forward-fold | 1
- chaturanga-dandasana | Four-Limbed Staff Pose | Caturaṅga Daṇḍāsana | Four-Limbed Staff Pose | arm-support | 3
- dandasana | Staff Pose | Daṇḍāsana | Staff Pose | seated | 1
- halasana | Plough Pose | Halāsana | Plough Pose | inversion | 3
- janu-sirsasana-a | Head-to-Knee Pose A | Jānu Śīrṣāsana A | Head-to-Knee Pose A | seated | 3
- karnapidasana | Ear Pressure Pose | Karṇapīḍāsana | Ear Pressure Pose | inversion | 3
- marichyasana-a | Pose Dedicated to the Sage Marichi A | Marīcyāsana A | Sage Marichi's Pose A | seated | 3
- marichyasana-c | Pose Dedicated to the Sage Marichi C | Marīcyāsana C | Sage Marichi's Pose C | seated | 3
- matsyasana | Fish Pose | Matsyāsana | Fish Pose | backbend | 3
- navasana | Boat Pose | Nāvāsana | Boat Pose | core | 3
- padahastasana | Hand Under Foot Pose | Pādahastāsana | Hand Under Foot Pose | standing | 3
- padangusthasana | Big Toe Pose | Pādāṅguṣṭhāsana | Big Toe Pose | standing | 2
- padmasana | Lotus Pose | Padmāsana | Lotus Pose | seated | 3
- parsvottanasana | Intense Side Stretch | Pārśvottānāsana | Intense Side Stretch Pose | standing | 3
- paschimottanasana | Seated Forward Fold | Paścimottānāsana | Intense West Stretch | seated | 2
- prasarita-padottanasana-a | Wide-Legged Forward Fold A | Prasārita Pādottānāsana A | Wide-Legged Intense Stretch A | standing | 2
- prasarita-padottanasana-c | Wide-Legged Forward Fold C | Prasārita Pādottānāsana C | Wide-Legged Intense Stretch C | standing | 3
- purvottanasana | Upward Plank | Pūrvottānāsana | Intense East Stretch | backbend | 3
- salamba-sarvangasana | Shoulderstand | Sālamba Sarvāṅgāsana | Supported Shoulderstand | inversion | 3
- samasthiti | Samasthiti | Samasthitiḥ | Equal Standing | standing | 1
- savasana | Corpse Pose | Śavāsana | Corpse Pose | supine | 1
- setu-bandhasana | Bridge Pose | Setu Bandhāsana | Bridge Pose | backbend | 3
- sirsasana | Headstand | Śīrṣāsana | Supported Headstand | inversion | 4
- supta-padangusthasana | Reclining Big Toe Pose | Supta Pādāṅguṣṭhāsana | Reclining Hand-to-Big-Toe Pose | supine | 2
- upavistha-konasana | Wide-Angle Seated Forward Fold | Upaviṣṭha Koṇāsana | Seated Wide-Angle Pose | seated | 3
- urdhva-dhanurasana | Upward Bow | Ūrdhva Dhanurāsana | Upward Bow / Wheel | backbend | 4
- urdhva-hastasana | Upward Salute | Ūrdhva Hastāsana | Upward Salute | standing | 1
- urdhva-mukha-svanasana | Upward-Facing Dog | Ūrdhva Mukha Śvānāsana | Upward-Facing Dog | backbend | 3
- utkatasana | Chair Pose | Utkaṭāsana | Fierce Pose | standing | 2
- uttanasana | Standing Forward Fold | Uttānāsana | Intense Stretch Pose | standing | 2
- utthita-parsvakonasana | Extended Side Angle | Utthita Pārśvakoṇāsana | Extended Side Angle Pose | standing | 3
- utthita-trikonasana | Extended Triangle | Utthita Trikoṇāsana | Extended Triangle Pose | standing | 2
- virabhadrasana-a | Warrior I | Vīrabhadrāsana A | Warrior I | standing | 3
- virabhadrasana-b | Warrior II | Vīrabhadrāsana B | Warrior II | standing | 3
- bhujangasana | Cobra | Bhujaṅgāsana | Cobra Pose | backbend | 2
- bitilasana | Cow | Biṭilāsana | Cow Pose | transition | 1
- camatkarasana | Wild Thing | Camatkārāsana | Wild Thing | backbend | 3
- dhanurasana | Bow | Dhanurāsana | Bow Pose | backbend | 3
- kapotasana | King Pigeon | Kapotāsana | King Pigeon Pose | backbend | 5
- marjaryasana | Cat | Mārjāryāsana | Cat Pose | transition | 1
- salabhasana | Locust | Śalabhāsana | Locust Pose | backbend | 2
- salamba-bhujangasana | Sphinx | Sālamba Bhujaṅgāsana | Sphinx Pose | backbend | 1
- setu-bandha-sarvangasana | Bridge | Setu Bandha Sarvāṅgāsana | Bridge Pose | backbend | 2
- ustrasana | Camel | Uṣṭrāsana | Camel Pose | backbend | 3
- ardha-navasana | Low Boat | Ardha Nāvāsana | Half Boat Pose | core | 3
- ashtanga-namaskara | Knees-Chest-Chin | Aṣṭāṅga Namaskāra | Eight-Limbed Salutation | core | 2
- bharmanasana | Tabletop | Bharmanāsana | Tabletop Pose | core | 1
- dandayamana-bharmanasana | Bird-Dog | Daṇḍāyamāna Bharmanāsana | Balancing Tabletop | core | 2
- forearm-plank | Forearm Plank | Makara Phalakāsana | Forearm Plank | core | 2
- phalakasana | Plank | Phalakāsana | Plank Pose | core | 2
- adho-mukha-vrksasana | Handstand | Adho Mukha Vṛkṣāsana | Downward-Facing Tree Pose | inversion | 4
- ardha-pincha-mayurasana | Dolphin Pose | Ardha Piñcha Mayūrāsana | Dolphin Pose | inversion | 2
- pincha-mayurasana | Forearm Stand | Piñcha Mayūrāsana | Feathered Peacock Pose | inversion | 4
- viparita-karani | Legs-up-the-Wall Pose | Viparīta Karaṇī | Legs-up-the-Wall Pose | inversion | 1
- ananda-balasana | Happy Baby Pose | Ānanda Bālāsana | Happy Baby Pose | restorative | 1
- apanasana | Knees-to-Chest Pose | Apānāsana | Knees-to-Chest Pose | restorative | 1
- ardha-purvottanasana | Reverse Tabletop | Ardha Pūrvottānāsana | Reverse Tabletop Pose | restorative | 1
- makarasana | Crocodile Pose | Makarāsana | Crocodile Pose | restorative | 1
- supta-baddha-konasana | Reclining Bound Angle Pose | Supta Baddha Koṇāsana | Reclining Bound Angle Pose | restorative | 1
- supta-virasana | Reclining Hero Pose | Supta Vīrāsana | Reclining Hero Pose | restorative | 1
- uttana-shishosana | Extended Puppy Pose | Uttāna Śiśosana | Extended Puppy Pose | restorative | 1
- agnistambhasana | Fire Log Pose | Agnistambhāsana | Fire Log Pose | seated | 3
- ardha-baddha-padma-paschimottanasana | Half Bound Lotus Forward Fold | Ardha Baddha Padma Paścimottānāsana | Half Bound Lotus Intense Stretch Pose | seated | 4
- ardha-matsyendrasana | Half Lord of the Fishes | Ardha Matsyendrāsana | Half Lord of the Fishes Pose | twist | 3
- bharadvajasana | Bharadvaja's Twist | Bharadvājāsana | Bharadvaja's Twist I | twist | 2
- eka-pada-rajakapotasana | Pigeon Pose | Eka Pāda Rājakapotāsana | One-Legged King Pigeon Pose | seated | 3
- gomukhasana | Cow Face Pose | Gomukhāsana | Cow Face Pose | seated | 3
- hanumanasana | Splits | Hanumānāsana | Monkey Pose (Front Splits) | seated | 5
- kurmasana | Tortoise Pose | Kūrmāsana | Tortoise Pose | seated | 5
- marichyasana-b | Pose Dedicated to the Sage Marichi B | Marīcyāsana B | Sage Marichi's Pose B | seated | 4
- marichyasana-d | Pose Dedicated to the Sage Marichi D | Marīcyāsana D | Sage Marichi's Pose D | twist | 5
- parivrtta-janu-sirsasana | Revolved Head-to-Knee Pose | Parivṛtta Jānu Śīrṣāsana | Revolved Head-to-Knee Pose | twist | 3
- sukhasana | Easy Seat | Sukhāsana | Easy Pose | seated | 1
- supta-matsyendrasana | Supine Twist | Supta Matsyendrāsana | Reclined Lord of the Fishes Pose | twist | 1
- triang-mukha-eka-pada-paschimottanasana | Three-Limbed Forward Fold | Triāṅg Mukha Eka Pāda Paścimottānāsana | Three-Limbed Face-to-Foot Pose | seated | 3
- utthan-pristhasana | Lizard Pose | Utthan Pṛṣṭhāsana | Lizard Pose | seated | 3
- vajrasana | Thunderbolt Pose | Vajrāsana | Thunderbolt Pose | seated | 1
- virasana | Hero Pose | Vīrāsana | Hero Pose | seated | 2
- anjaneyasana | Low Lunge | Añjaneyāsana | Low Lunge | standing | 2
- ardha-chandrasana | Half Moon Pose | Ardha Candrāsana | Half Moon Pose | standing | 3
- garudasana | Eagle Pose | Garuḍāsana | Eagle Pose | standing | 3
- high-lunge | High Lunge | Utthita Aśva Sañcālanāsana | Crescent High Lunge | standing | 2
- malasana | Garland Pose | Mālāsana | Garland Pose | standing | 2
- natarajasana | Dancer Pose | Naṭarājāsana | Lord of the Dance Pose | standing | 4
- parighasana | Gate Pose | Parighāsana | Gate Pose | standing | 2
- parivrtta-parsvakonasana | Revolved Side Angle | Parivṛtta Pārśvakoṇāsana | Revolved Side Angle Pose | twist | 4
- parivrtta-trikonasana | Revolved Triangle | Parivṛtta Trikoṇāsana | Revolved Triangle Pose | twist | 4
- parivrtta-utkatasana | Revolved Chair | Parivṛtta Utkaṭāsana | Revolved Chair Pose | twist | 3
- prasarita-padottanasana-b | Wide-Legged Forward Fold B | Prasārita Pādottānāsana B | Wide-Legged Intense Stretch B | forward-fold | 2
- prasarita-padottanasana-d | Wide-Legged Forward Fold D | Prasārita Pādottānāsana D | Wide-Legged Intense Stretch D | forward-fold | 3
- skandasana | Side Lunge | Skandāsana | Side Lunge | standing | 3
- tadasana | Mountain Pose | Tāḍāsana | Mountain Pose | standing | 1
- urdhva-prasarita-eka-padasana | Standing Split | Ūrdhva Prasārita Eka Pādāsana | Standing Split | standing | 4
- utkata-konasana | Goddess Pose | Utkaṭa Koṇāsana | Goddess Pose | standing | 2
- utthita-hasta-padangusthasana-b | Extended Hand-to-Big-Toe Pose B | Utthita Hasta Pādāṅguṣṭhāsana B | Extended Hand-to-Big-Toe Pose B | standing | 4
- utthita-hasta-padangusthasana | Hand-to-Big-Toe Pose | Utthita Hasta Pādāṅguṣṭhāsana | Extended Hand-to-Big-Toe Pose | standing | 4
- viparita-virabhadrasana | Reverse Warrior | Viparīta Vīrabhadrāsana | Reverse Warrior | standing | 2
- virabhadrasana-c | Warrior III | Vīrabhadrāsana C | Warrior III | standing | 3
- vrksasana | Tree Pose | Vṛkṣāsana | Tree Pose | standing | 2
- aerial | Aerial | - | Aerial | aerial | 5
- bottom-turn | Bottom Turn | - | Bottom Turn | turning | 4
- cross-step | Cross-Step | - | Cross-Step | riding | 4
- cutback | Cutback | - | Cutback | turning | 4
- duck-dive | Duck Dive | - | Duck Dive | prone | 3
- layback | Layback | - | Layback | turning | 5
- lineup-sit | Sitting in the Lineup | - | Sitting in the Lineup | waiting | 1
- noseride | Noseride | - | Noseride | trim | 4
- paddling | Paddling | - | Paddling | prone | 1
- pop-up | Pop-Up | - | Pop-Up | transition | 3
- takeoff | Takeoff | - | Takeoff | riding | 3
- top-turn | Top Turn | - | Top Turn | turning | 4
- tube-stance | Tube Stance | - | Tube Stance | riding | 5
