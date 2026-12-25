# F - Visual review of all yoga poses (input for E5 and E6)

R = `/private/tmp/claude-501/s/059901273825/scratchpad/renders`, S = `R/sheets`.

## Summary

1. Printable paged sheets (`sheet --spec`, the main teacher output) are broken in every `hand > 0` style: black half-discs at joints, hands, feet and heads. Proof: `S/../cli-paged-proof.png`; control with `hand: 0` is clean: `R/cli-paged-proof-blueprint.png`.
2. The same pen library leaves visible gaps at knees, elbows, wrists and ankles in normal renders (`R/caption-default.png`, `S/big-06.png`).
3. `--caption` cuts the cue text off on both sides at the default 600x800 size (`R/caption-default.png`).
4. 108 of 108 yoga poses rendered, 0 failures. Verdicts (posture and default camera, renderer-wide defects not counted): 46 OK, 33 minor, 29 wrong.
5. The wrong poses are mostly one kind: the defining contact is missing (bind, hand to foot, sole to sole, hips to heels, knees to floor, legs wrapped). 108/108 rendering cleanly does not mean the asana is right.
6. The figure has no body in `stick`, `blueprint`, `minimal`: no torso volume, no hands, feet are a short tick, the side view collapses left and right into one line.
7. `anatomy` style is unreadable: loose muscle capsules cover the joints and form no body (`R/anatomy/virabhadrasana-b.png`, `S/anatomy-01.png`).
8. `silhouette` torso is a black block that hides the arms (Easy Seat, Eagle in `S/style-silhouette-six.png`).
9. Mirrored "right side" steps carry no L/R label on contact and sequence sheets, and the camera is not mirrored, so the working leg is drawn as the faded far leg (`S/seq-ashtanga-primary-1.png` cells 16/17).
10. Far-limb fading misfires: symmetric or load-bearing limbs turn pale (`urdhva-hastasana` arms, `skandasana` both legs, `natarajasana` standing leg).

## Inventory

- Poses: `poses/yoga` holds 108 `.pose.yaml` (`find poses -name '*.pose.yaml'` = 121, of which 13 surf). Sequences: 4 (ashtanga-primary 60 steps, hatha-beginner 25, surya-a 11, surya-b 15).
- Files read for this review: `src/render/{scene,figure,head,hand,props,project,styles,sheet,sheet-page,sheet-layout,camera}.ts`, `src/model/{sheet,steps}.ts`, `src/cli/commands/render.ts`.
- CLI: output paths outside the repo work for `render` and `sheet`. `sheet` accepts an arbitrary pose list, but labels cells with the pose name, not the id, so the audit sheets were composed with the engine's own `renderSheet`.
- Method: every pose as anatomy (default camera), stick front/side/three-quarter, and a large stick sheet at default camera with left = blue, right = red. All sheets were viewed.
- Posture judgements use my own knowledge of the asanas, not a cited reference text (E6 must cite one). Distances are from the solved skeleton (stature = 1.0; 0.1 is about 17 cm), script `scratchpad/metrics.mts`.

### Contact sheets
- Anatomy, default camera: `S/anatomy-01.png` to `S/anatomy-09.png`
- Stick front/side/3q: `S/views-01.png` to `S/views-11.png`
- Large, default camera, L blue / R red: `S/big-01.png` to `S/big-12.png`
- Sequences: `S/seq-ashtanga-primary-{1,2,3}.png`, `S/seq-hatha-beginner-{1,2}.png`, `S/seq-surya-namaskara-a-1.png`, `S/seq-surya-namaskara-b-1.png`, `R/cli-sheet-hatha.png`
- Styles: `S/styles-virabhadrasana-b.png`, `S/style-{silhouette,poster,blueprint,anatomy}-six.png`, `R/styles/*.png`
- Paged A4: `S/paged-a4-primary-{1..6}.png` (viewed 1 and 3)

## Per-pose verdicts (all 108)

Camera in brackets = pose default.

- adho-mukha-svanasana [side]: OK
- adho-mukha-vrksasana [side]: OK - arms and head merge into one line in side view
- agnistambhasana [3q]: minor - shins form a box, not clearly stacked one on the other
- ananda-balasana [3q]: wrong - hands do not hold the feet (hand to ankle 0.109, to toe 0.176)
- anjaneyasana [side]: OK
- apanasana [side]: minor - arms do not visibly wrap the shins
- ardha-baddha-padma-paschimottanasana [side]: wrong - no half-lotus visible, no bind (hand to toe 0.105 / 0.181), rear arm ends in the air
- ardha-chandrasana [front]: OK
- ardha-matsyendrasana [3q]: wrong - no arm hooks outside the opposite knee (nearest elbow to knee 0.135)
- ardha-navasana [side]: OK
- ardha-pincha-mayurasana [side]: OK
- ardha-purvottanasana [side]: OK
- ardha-uttanasana [side]: minor - back has a hump at the lumbar joint, not flat
- ashtanga-namaskara [side]: OK
- astavakrasana [3q]: wrong - ankles not crossed (0.163 apart), legs do not clasp an arm
- baddha-konasana [side]: wrong - knees high (y 0.216, should be near floor), soles apart (toe to toe 0.170); side camera hides the shape, needs front
- bakasana [side]: OK
- balasana [side]: wrong - hips not on heels (hip y 0.171, hip to ankle 0.188)
- bharadvajasana [3q]: minor - twist barely reads, hands do not clearly reach knee/floor
- bharmanasana [side]: minor - back slopes up to the head instead of level
- bhujangasana [side]: OK
- bitilasana [side]: minor - no belly drop, looks like neutral table with head up
- camatkarasana [side]: OK
- chaturanga-dandasana [side]: OK - elbow hidden behind the trunk line
- dandasana [side]: minor - elbows strongly bent, arms should be straight
- dandayamana-bharmanasana [side]: OK
- dhanurasana [side]: OK
- eka-pada-koundinyasana [3q]: minor - arms straight, should bend to about 90 degrees; 3q flattens the leg split
- eka-pada-rajakapotasana [side]: minor - front shin and hip level unreadable in side view, hips high
- forearm-plank [side]: OK
- garudasana [3q]: wrong - legs not wrapped (toe to opposite ankle 0.180), standing knee hardly bent
- gomukhasana [3q]: minor - hands do not clasp (0.096 gap), knees not stacked (y 0.076 / 0.026)
- halasana [side]: OK
- hanumanasana [side]: OK
- high-lunge [side]: OK
- janu-sirsasana-a [side]: wrong - bent knee points at the ceiling (kneeR y 0.241), it must rest on the floor
- kapotasana [side]: wrong - elbows in the air (y 0.179), arms straight
- karnapidasana [side]: minor - knees do not frame the ears, head hides the shape
- kurmasana [3q]: wrong - reads as a flat tangle; legs over shoulders not visible from any rendered view
- makarasana [side]: minor - arms unreadable
- malasana [front]: wrong - hips above knees (hip y 0.261, knee y 0.227), elbows not against knees (0.221), hands apart (0.171)
- marichyasana-a [side]: wrong - hands not bound (0.201 apart)
- marichyasana-b [side]: wrong - not bound (0.201), half-lotus not visible, picture nearly equals A
- marichyasana-c [side]: wrong - no bind (hands 0.530 apart), one arm raised in the air
- marichyasana-d [3q]: wrong - no bind (0.530), half-lotus not visible
- marjaryasana [side]: minor - rounded spine is a kinked polyline
- matsyasana [side]: minor - straight legs; the Ashtanga form used by the bundled primary series has lotus legs
- natarajasana [side]: minor - hand and foot do not quite meet (0.065), standing leg drawn faded
- navasana [side]: OK
- padahastasana [side]: minor - hands in front of the feet (0.060), not under the soles
- padangusthasana [side]: OK
- padmasana [side]: wrong - feet not on opposite thighs (ankle to opposite hip 0.193), side camera hides the lotus
- parighasana [front]: minor - top arm goes up, does not sweep over toward the extended foot
- parivrtta-janu-sirsasana [front]: minor - top hand does not reach the foot; leg runs off the mat line
- parivrtta-parsvakonasana [3q]: minor - back leg drawn pale, bottom arm placement unclear
- parivrtta-trikonasana [3q]: minor - back leg pale, twist hard to read
- parivrtta-utkatasana [3q]: wrong - elbow nowhere near the opposite knee (0.271), no visible twist
- parsva-bakasana [3q]: wrong - the two legs are apart (ankles 0.163) and not resting on an arm
- parsvottanasana [side]: OK
- paschimottanasana [side]: minor - shallow fold, elbows dip to the floor
- phalakasana [side]: OK
- pincha-mayurasana [side]: OK
- prasarita-padottanasana-a [front]: OK
- prasarita-padottanasana-b [front]: minor - hands end in space near the waist, not clearly on hips
- prasarita-padottanasana-c [front]: minor - clasped arms point up, do not go over toward the floor
- prasarita-padottanasana-d [front]: OK
- purvottanasana [side]: OK
- salabhasana [side]: OK
- salamba-bhujangasana [side]: minor - elbows ahead of the shoulders
- salamba-sarvangasana [side]: OK
- samasthiti [front]: OK - no feet visible
- savasana [side]: wrong camera - the whole pose is one horizontal line; default should be top
- setu-bandha-sarvangasana [side]: OK
- setu-bandhasana [side]: wrong - looks like a wheel preparation; Ashtanga form is on the crown with near-straight legs and arms crossed on the chest
- sirsasana [side]: OK
- skandasana [front]: wrong - hips high above the bent knee (hip y 0.277, knee y 0.143), not a deep side lunge; both legs pale
- sukhasana [3q]: minor - crossed shins do not read, front view shows a flat shape
- supta-baddha-konasana [top]: wrong - soles do not touch (toes 0.257 apart)
- supta-matsyendrasana [top]: minor - head at bottom unlike the other top views, twist hard to read
- supta-padangusthasana [side]: OK
- supta-virasana [top]: minor - folded shins barely read
- tadasana [front]: OK - no feet visible
- tittibhasana [3q]: minor - legs do not rest over the upper arms
- triang-mukha-eka-pada-paschimottanasana [side]: minor - folded-back leg invisible in side view
- upavistha-konasana [side]: wrong - legs not wide (ankles 0.183 apart)
- urdhva-dhanurasana [side]: OK
- urdhva-hastasana [front]: OK - arms wrongly faded
- urdhva-mukha-svanasana [side]: OK
- urdhva-prasarita-eka-padasana [side]: minor - lifted leg low, torso not on the standing leg, kink at pelvis
- ustrasana [side]: wrong - hands float above the heels (0.178, hand y 0.177)
- utkata-konasana [front]: OK
- utkatasana [side]: minor - head tips back behind the arms
- uttana-shishosana [side]: OK
- uttanasana [side]: minor - feet hover (toe y 0.027) while the hands are on the floor
- utthan-pristhasana [side]: OK
- utthita-hasta-padangusthasana [side]: wrong - hand does not hold the toe (0.187 gap)
- utthita-hasta-padangusthasana-b [front]: wrong - hand does not hold the toe (0.136 gap)
- utthita-parsvakonasana [front]: OK
- utthita-trikonasana [front]: OK
- vajrasana [side]: wrong - hips hover above the heels (hip y 0.167, to ankle 0.199); virasana (0.033) shows what contact looks like
- vasisthasana [side]: minor - support hand floats (y 0.030)
- viparita-karani [side]: wrong - legs stand free of the wall (ankle x 0.085, wall x 0.12)
- viparita-virabhadrasana [front]: OK
- virabhadrasana-a [side]: OK
- virabhadrasana-b [front]: OK
- virabhadrasana-c [side]: OK
- virasana [side]: OK
- vrksasana [front]: wrong - raised foot floats free of the standing leg (ankle to standing knee 0.140)

Count: OK 46, minor 33, wrong 29 (sum 108, counted with grep on the lines above; `savasana` counted as wrong).

## Findings

1. **Paged sheets are destroyed by the pen effect.** `src/render/sheet-layout.ts:6` lays out in mm (1 unit = 1 mm), `src/render/hand.ts:80-93` hands those small coordinates to `perfect-freehand`. The library has absolute-unit thresholds (its minified source `node_modules/perfect-freehand/dist/esm/index.mjs` contains `F-b<3` - skip points within 3 units of the stroke end). On a 45 mm cell that is most of a bone. Proof by CLI: `R/cli-paged-proof.png` (stick, broken) vs `R/cli-paged-proof-blueprint.png` (`hand: 0`, clean). Very sure of the defect; my inference that this threshold is the whole cause. No golden or test caught it, so E0 goldens must include a paged sheet and be looked at before freezing.
2. **Joint gaps** in every `hand > 0` style: knees, elbows, ankles, wrists show a white break (`R/caption-default.png`, `S/big-06.png`); absent in blueprint (`S/style-blueprint-six.png`). Same code path (`figure.ts:61` boneLine draws each bone as a separate stroke).
3. **Caption overflow.** `scene.ts:149-170` draws each cue as one unwrapped line; `fitText` (`scene.ts:104`) is used only for title and Sanskrit. `R/caption-default.png`.
4. **No body.** Stick has `torsoWidth: 0` (`styles.ts`); the trunk in heavy styles is a closed spline through shoulders, chest and hips (`figure.ts` torsoShape). In silhouette/poster/ink it is a pillow-shaped block that does not follow the spine curve in the front or 3q view and covers the arms (`S/style-silhouette-six.png`). In side view it collapses to a thick line.
5. **Head.** The head bone is painted as a limb too: the line runs through the hollow blueprint head (`S/style-blueprint-six.png`) and sticks out above the silhouette head as a nub. The two-tone shade reads as a split egg, not a gaze direction. In front views of folded or lying poses the head covers the body (`S/views-02.png`).
6. **Hands and feet** do not exist as shapes: a hand is the last segment of the arm, a foot a short tick; in front view standing feet shrink to dots (`S/big-09.png` tadasana). Grips, palms on floor, toe tuck cannot be shown.
7. **Far-limb fade** (`figure.ts` FAR_DEPTH 0.02 against mean torso depth) pales limbs that are not "the far side": urdhva-hastasana arms, skandasana legs (`S/big-07.png`, `S/big-08.png`, `S/big-09.png`), natarajasana standing leg, parivrtta poses' back leg. On paper the pale limb nearly disappears.
8. **Scale differs per cell.** Every pose is auto-fitted (`scene.ts:184-197`, `project.ts:39`), so head size and line weight change between cells of one sheet (`S/views-01.png` ardha-baddha front head vs handstand head; `S/paged-a4-primary-1.png` standing vs chaturanga body length). A sheet needs one shared scale.
9. **Floor and mat.** Edge-on the mat is two wobbly crossing lines; from above it is an outline with an open corner (`S/big-08.png`); the floor line is shorter than the figure (`S/big-06.png` parivrtta-janu). In side view lying limbs merge with the floor line (savasana, supta poses).
10. **Mirrored side.** `steps.ts:19-22` flips only `figure.mirror`, the camera stays; `steps.ts:34` labels both sides identically. `render/sheet.ts` adds no L/R. `sheet-page.ts` adds L/R only when `show.breath` is true (side is tied to the breath flag).
11. **Three-quarter view** reads worst for floor poses: the low elevation squashes legs into the mat, near/far is carried only by the pale stroke, and the mat angle differs from what the figure suggests (`S/views-05.png`, `S/views-09.png`).
12. **Cell layout.** Figures sit in the lower half with a large empty band under the title; flat poses use under 20 percent of the cell. Cell numbers collide with long titles (`S/seq-ashtanga-primary-1.png` 14, 15, 19; `S/paged-a4-primary-3.png` 22, 27, 28). Title size changes cell by cell because each is shrunk alone. Hatha page 2 holds a single cell in the audit's 24-per-page split (audit layout, not a repo defect).
13. **Spine** is a few straight segments, so cat, wheel, camel and cobra show corners instead of curves (`S/big-06.png`, `S/big-09.png`).
14. **Lint does not check the asana.** 29 wrong poses ship with satisfied contact declarations: `contact` lists what happens to touch the floor, and there is no way to say "this hand holds that foot" or "soles together".

### The 7 styles
- stick: the only usable default; gaps and no body.
- anatomy: unusable (capsules, no outline, hides joints and posture).
- silhouette: torso block hides arms; head nub; grey shade ugly.
- blueprint: cleanest and most exact; line through the head.
- ink: nearly the same as poster (same pillow torso, thicker lines).
- poster: same pillow torso, orange head is the only difference in character.
- minimal: too faint to print (pale grey 1 percent line, `S/styles-virabhadrasana-b.png`).

## Ranked: 15 renderer changes

1. Run the pen in a scale-independent space (scale up before `getStroke`, scale back) - all paged sheets. `R/cli-paged-proof.png`.
2. Continuous limbs, no gaps at joints (one stroke per limb chain or round joint caps) - all poses. `S/big-06.png`.
3. A real body: tapered limbs and a torso that follows the spine in every view - all poses; key for twists and backbends. `S/style-silhouette-six.png`.
4. Hands and feet shapes with palm/sole orientation - tadasana, dog, planks, all binds. `S/big-09.png`.
5. Depth order with a gap/halo where limbs cross, replacing the pale fade - skandasana, parivrtta poses, seated binds. `S/big-07.png`, `S/big-05.png`.
6. One shared scale per sheet. `S/paged-a4-primary-1.png`.
7. Wrap and fit captions. `R/caption-default.png`.
8. Per-pose best camera plus camera mirrored with the side, and an L/R label on every sheet type. `S/seq-ashtanga-primary-1.png`.
9. Head: stop painting the head bone, clear gaze mark, never hide the body. `S/style-blueprint-six.png`.
10. Smooth spine curve. `S/big-06.png` (marjaryasana, matsyasana).
11. Floor and mat: one clean ground line at least as wide as the figure, closed mat, contact marks. `S/big-06.png`, `S/big-08.png`.
12. Replace or rebuild the anatomy muscle layer on top of the body outline. `S/anatomy-01.png`.
13. Separate left and right in side view (offset or tone) so the second leg is visible. `S/big-02.png`.
14. Tight cell layout: centre the figure, one title size, number outside the title box. `S/seq-ashtanga-primary-2.png`.
15. Style set: cut or differentiate ink/poster/minimal; give each a print check. `S/styles-virabhadrasana-b.png`.

## Ranked: pose data to fix

Priority A (sequence or beginner poses, visibly the wrong posture): janu-sirsasana-a (knee up), baddha-konasana, balasana, padmasana, upavistha-konasana, marichyasana-a, -c, vrksasana, savasana (camera), utthita-hasta-padangusthasana (and -b), setu-bandhasana, supta-baddha-konasana.
Priority B (well-known poses): malasana, ustrasana, vajrasana, garudasana, ardha-matsyendrasana, parivrtta-utkatasana, viparita-karani, skandasana, kapotasana, marichyasana-b, -d, ardha-baddha-padma-paschimottanasana, ananda-balasana.
Priority C (advanced): parsva-bakasana, astavakrasana, kurmasana.
Then the 33 minor ones above. Each defect is in the per-pose list.

## Ticket proposals

1. (E5, S) Scale-independent pen. Why: paged sheets broken. Files: `src/render/hand.ts`, new test in `tests/`. Steps: failing test that renders one pose at width 45 and width 450 and compares stroke outline area relative to size; normalise coordinates around `getStroke`. Proof: test green and `sheet --spec` PNG viewed. Do first, before E0 goldens of paged sheets.
2. (E5, S) Close joint gaps. Files: `src/render/hand.ts`, `figure.ts`. Proof: test that adjacent bone outlines overlap at each joint. After 1.
3. (E5, S) Caption wrap/fit. Files: `src/render/scene.ts`. Proof: test that no text line exceeds 0.9 x width for all 108 cues.
4. (E5, S) Side labels and mirrored camera. Files: `src/model/steps.ts`, `src/render/sheet.ts`, `sheet-page.ts`. Proof: right-side step renders "R" and the working leg is near.
5. (E5, S) Head: do not paint the head bone over/through the head. Files: `src/render/figure.ts`. Proof: no `data-bone="head"` path in output.
6. (E5, M) Shared scale per sheet. Files: `sheet.ts`, `sheet-page.ts`, `scene.ts`. Proof: identical head radius in all cells.
7. (E5, L) Body geometry (tapered limbs, spine-following torso, hands, feet) as one new module under `src/render/body/`; split into torso, limbs, hands/feet tickets. Proof: goldens plus viewed sheets.
8. (E5, M) Crossing halos instead of depth fade. Files: `figure.ts`, `styles.ts`.
9. (E5, M) Floor/mat drawing. Files: `props.ts`, `scene.ts`.
10. (E5, M) Anatomy layer rebuild on the body outline. Files: `anatomy.ts`. After 7.
11. (E6, M) Relational pose assertions in the format (`touch: [handTipL, toeL, tolerance]`) checked by lint, so binds and contacts are testable. Files: `src/model/schema.ts`, `src/anatomy/validate.ts`. Belongs before the E6 fixes and into the v3 format spec (E3).
12. (E6, S each) Fix poses in disjoint batches of 4-5 files: batch per priority list above. Proof: the pose's `touch` assertions pass and the render is viewed from two cameras.
13. (E6, S) Default camera review: savasana to top, baddha-konasana and padmasana to front or 3q. Files: the pose YAML.
14. (E0, S) Script that regenerates the audit contact sheets (all poses, ids as labels, plus paged sheet) into an ignored folder, so every E5/E6 ticket can be looked at with one command.

## Open questions the code cannot answer

- Which reference defines each asana variant (for example setu-bandhasana, matsyasana)? Recommendation: Ashtanga forms follow the Ashtanga vinyasa tradition for poses in `poses/yoga/ashtanga`, a single named general reference for the rest, recorded per pose.
- Keep the hand-drawn wobble at all? Recommendation: keep as one token, but default print styles to ruled continuous limbs until ticket 1 and 2 are done.
