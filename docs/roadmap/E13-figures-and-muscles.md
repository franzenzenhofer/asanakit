# E13 - Figures and muscles that are right

Status: open. The owner's order of 2027-01-01: the drawing of the figures and the muscles must be 100 % correct, with open models where they exist.

Until now muscles were judged by eye. Since 2027-01-01 they are measured against an open body: BodyParts3D 4.0 (CC BY 4.0, credit needed), for four muscles Z-Anatomy (CC BY-SA: for measuring only, its
shapes never ship). The measurements are in `research-2027-01/anatomy.md`. No muscle is on the wrong bone or side; many are turned, too narrow or too short.
The default stays the traditional hand-drawn figure (E5-22).

The drawing was reviewed on the same day: 1,250 pictures, all 154 asanas in all five styles. 179 faults in 16 groups: 22 wrong, 121 ugly, 36 tiny (`research-2027-01/drawing.md`). E13-02 and E13-13 to E13-20
repair them. Every fault of Outline counts for Anatomy too, because both have the same lines.

### E13-01 The measurement as a tool of the repository
- Goal: one command says how far each of our muscles is from the model, so that "right" has a number.
- Files: `scripts/anatomy/` (new), `docs/library/references.md`.
- Steps: take over the scripts of the trial; the model itself is not committed; the measured numbers of the model are, with the credit.
- Proof: the command repeats the table of the trial; a test fails when a muscle leaves its limits.
- Depends on: nothing. Size: M.
- Built: medians let a quadriceps pass that was far too narrow above the knee, so both edges are compared in every tenth of the way, with 12 degrees as the limit.
  How a muscle widens and narrows is taken from the model and is data (`rounds` in `muscles.ts`), no longer one number for all.

### E13-02 No limb is missing in Solid
- Goal: in Solid every limb that is not hidden is there and hangs on the body. 30 faults, 17 of them wrong; the worst is ustrasana from the back without both legs.
- Files: `packages/engine/src/render/body/figures.ts`, `body/scraps.ts`.
- Proof: a test for each of the 17, failing first; the pictures of `research-2027-01/drawing.md` again, before and after.
- Depends on: nothing. Size: M.

### E13-03 Thigh: quadriceps, hamstrings, adductors
- Goal: quadriceps 42 degrees further out, hamstrings 25 degrees further in, adductors narrower below the middle.
- Files: `packages/engine/src/anatomy/muscles.ts`, `render/body/muscle-strips.ts`.
- Proof: E13-01 within its limits; Anatomy pictures of all asanas looked at, from the front and the back.
- Depends on: E13-01. Size: M.
- Built: a muscle may have several pieces on one bone of a limb, so that it can change its width and its side on the way.
- Found: straight from behind, the outer edge of the quadriceps is a narrow band beside the hamstrings, which reads as a fault. It is not drawn (E13-09). From the inner side of a leg only a little of it is left near the knee, so four far legs
  (virabhadrasana-a, parivrtta-trikonasana, parsvottanasana, eka-pada-koundinyasana) show none from their own camera any more. That is how it is in people.

### E13-04 Seat and hip: gluteus, hip flexors, the hip joints
- Goal: gluteus off the gluteus medius and in place below; hip flexors from the trunk over the groin; our hip joints (0.085 of the height from the middle, the model 0.051) checked and decided.
- Why: two measurements agree that our hips are too wide: 0.259 of the height across, people of ANSUR II 0.197 (men) and 0.217 (women).
- Files: `anatomy/muscles.ts`, `core/rig.ts` in `packages/engine/src`.
- Note: a change of the joints moves every figure. It is measured first, and made only if the figures get truer.
- Depends on: E13-03. Size: L (split: muscles, joints).

#### The hip joints, decided on 2027-01-02: 0.0615 of the height from the middle
- Why this number: with the thigh we have (0.042 thick at the hip) the hips are then 0.207 of the height across. That is the mean of ANSUR II, 0.197 in 4082 men and
  0.217 in 1986 women. At 0.051, the number of the model, the thigh would have to get thinner or the trunk be wider than both hips.
- Trial, asanas of 169 that fail lint, overlap or balance before any repair: 27 at 0.075, 43 at 0.07, 84 at 0.0615, 109 at 0.051. Nearly all because legs that touched are now in each other.
- The default figure keeps its character at every width tried; only the line of the hips gets shorter.
- Done: 110 asanas have a new figure. 84 of them failed. The others follow a base that changed, or a hand had slipped up to 0.023 off the foot it holds, or a knee off the foot under it,
  which no limit notices. The places a figure claims are again as near as before.
- The standing leg, its lean in degrees before and after: `ardha-chandrasana` 17 and 4, `virabhadrasana-c` 12 and 5.5, `garudasana` 11.8 and 4.5,
  `utthita-hasta-padangusthasana` 11 and 5, its B 11 and 8, its C 11 and 5, `natarajasana` 10 and 3.5, `urdhva-prasarita-eka-padasana` 10 and 0.5, `vrksasana` 9 and 7,
  `svarga-dvijasana` 7.6 and 5, `ardha-baddha-padmottanasana` 5 and 2. That is as upright as the search found it with the weight over the foot, the sole flat and the foot pointing where it did.
- No check noticed a standing foot that tips onto its edge or a lifted leg that turns from the side to the front. Both happened on the way (Tree by 28 degrees). Now
  `tests/library/standing-feet.test.ts` measures the soles, and the asanas on one leg claim the way of the leg and the foot with the new relations `forward`, `backward`,
  `leftward` and `rightward`. Every bone of every new figure was compared with the old one too: none but the collarbone of `utthita-hasta-padangusthasana` (16) has turned by more than 14 degrees.
- Proof: `tests/render/trunk.test.ts` measures the hips in the drawn body; lint, overlap, balance and the tests of the drawing over all asanas.
- In the drawings closed legs now touch: their two inner lines end together in the crotch, and the test of the line ends knows that. Thirteen asanas got one degree
  at a joint where a hair decided what is painted in front, or how wide a gap or a slit is. Cases that were looked at are in the lists of the tests. Three open
  places in `contour.test.ts` are faults of the drawing: `tittibhasana` from the back, `supta-padangusthasana` from three-quarter and `salabhasana` from the top.
- Of the 21 asanas that came after that, nine were fitted to the new hips. One thing no check saw: a search can let a limb slip through another one, and the asana is then
  a different one without any overlap. It had happened in `kukkutasana`, `vatayanasana` and both forms of `dwi-pada-sirsasana`. For every pair of limbs in every new figure the side on which
  they pass each other was compared with the old one, and these four were fitted again. Since then `tests/library/limb-order.test.ts` holds
  every asana whose limbs cross to the stored side (`npm run limb-order`). Left as they are: the clasped hands of `baddha-virabhadrasana`, and `dhanurasana` with its
  side form, where the hands now hold the ankles from the outside.
- Of the 13 asanas of E14-11 and E14-12, four were fitted. In `parsva-halasana` the narrower hips alone had made the straight legs cross: the new test found it.
- The test of the budget of a sheet file holds the 90 longest asanas now: the longest hundred are 251 KB, and a stored short link takes 250 KB. The budget is the same.

#### The muscles on the new hips, 2027-01-02
- No muscle is outside the limits any more (`OUTSIDE` in `scripts/anatomy/limits.ts` is empty). The obliques and the adductors were inside them on the narrower pelvis as they are.
- Gluteus: at the line of the hips the piece on the trunk and the one on the thigh are now in one place. It lay 24 degrees too far out beside the sacrum and 42 on the thigh; now no edge is
  off by more than 12. It is 98 and 94 % on the muscle of the model and covers 93 % of it.
- Changed in the measure: each of the two, trunk and thigh, is compared up to the line of the hips, where its skin ends. Before, the same flesh counted on both.
- Changed in the measure: the hip flexors are measured as one sees them from the front. They lie in the pelvis and beside the spine, so round the middle of the body they were behind, where nobody
  looks for them. Seen from the front they come from beside the last thoracic vertebra, get wide in the pelvis and go narrow over the groin to the inside of the femur. They are drawn that way.
- Built: a muscle that goes on from the trunk to a limb is round where it begins and ends, not at the joint. The hip flexors were waisted in the groin.
- Built: over the open seat of a bent hip the gluteus is as wide as the seat, which is a larger ball than the thigh is thick. In utkatasana its outer edge had a bite.
- Built: with the leg taken back and turned out the gluteus turns on its way down the thigh, not at the trunk. In virabhadrasana-a a wedge of paper was between its two pieces.
- Built: the hip flexors go over the groin without a gap. The ground under their piece on the thigh was laid over the one on the trunk.
- Built: where the abdominals cover more than 70 % of the hip flexors, nothing is drawn of them. What was left came out between the others in torn corners.
- Built: of a stretched gluteus of which only the edge comes round the seat to the front, as in sukhasana and utpluthih, nothing is drawn: less than 0.11 of its length times the width it shows.
- Built: where the hip is stretched back the gluteus goes on to the thigh without a step and without a wedge of paper. The row that both pieces share was left out when it crossed the one before it.

### E13-05 Shin: gastrocnemius and tibialis anterior
- Goal: calf 29 degrees further in and a third wider, tibialis narrower.
- Depends on: E13-01. Size: S. Files: `anatomy/muscles.ts`. Proof: as E13-03.
- Built: a muscle that comes round the edge of the body begins round there (`strip-net.ts`). Cut off straight, the calf looked torn from the front.

### E13-06 Arm and shoulder: deltoid, rotator cuff, biceps, forearm
- Goal: forearm flexors 43 degrees towards the little finger, rotator cuff higher, deltoid wider, biceps narrower.
- Depends on: E13-01. Size: M. Files: `anatomy/muscles.ts`. Proof: as E13-03.
- Built: the deltoid begins as a cap on top of the shoulder and is round only at its end.
- Changed in the limits of E13-01: the width counts in degrees round the body, 15 % or one cell of 6. Our trunk is more slender than the model, so its muscles are narrower in length and right in place.

### E13-07 Trunk in front: pectoralis, rectus abdominis, obliques, serratus
- Goal: obliques begin at the pelvis and get their width, rectus wider and down to the pubis, pectoralis wider, serratus further back.
- Depends on: E13-01. Size: M. Files: `anatomy/muscles.ts`. Proof: as E13-03.
- Found: the goal for the obliques was measured with their sheath, which lies over the rectus abdominis and is tendon. Without it they begin 0.15 above the hips and are 72 degrees wide,
  not 114. They are drawn that way: beside the rectus, not over it.

### E13-08 Back: latissimus, erector spinae, trapezius
- Goal: latissimus wider, further back and up to the armpit; erector spinae wider and up to the neck; trapezius down to the last thoracic vertebra.
- Depends on: E13-01. Size: M. Files: `anatomy/muscles.ts`. Proof: as E13-03.
- Found: at the shoulder blades the erectors of the model are wide again, but there they are a thin sheet. Ours get narrower from there up, within the limit.
- Decided: the latissimus ends at the armpit, without a piece on the upper arm. It was tried: the end is a tendon deep between other muscles, and as a patch on the arm it looked torn off.

### E13-09 The upper muscle lies on top
- Goal: where two muscles overlap, the one that is nearer to the skin is drawn over the other, in the picture and in 3D.
- Why: today the order of the list decides, and in 50 of 158 cases the deeper muscle goes on top.
- Files: `packages/engine/src/render/body/muscle-regions.ts`, `muscle-sheets.ts`, `anatomy/muscles.ts` (the layer is data).
- Proof: a test over all asanas and all pairs whose order in the body is known.
- Depends on: E13-03 to E13-08. Size: M.
- Decided: two that lie side by side in the body cover each other only because a patch at the edge of a limb is made wide enough to be read. There the hamstrings are over the quadriceps and the triceps
  over the biceps, because they would be lost otherwise. The test does not count them among the known pairs.
- Decided: a muscle of the front of a limb that is looked at from behind, or the other way round, is not drawn if less than a fifth of the width of the limb is seen of it
  everywhere. Of a muscle that others cover, less than 15 % is not drawn either: from the side that is the erectors beside the latissimus in about a dozen standing asanas.
- Decided: a patch smaller than four square line widths is drawn only if it is at least 35 % of its muscle. Under crossed shins a scrap of a hip flexor stood alone.
- Built: a head that the drawing puts in front of the trunk hides every muscle under it, with paper beside its line. By the depth of the skin alone the trapezius reached into it.
- Built: left and right of a symmetric asana are alike from the front and the back (`tests/render/muscle-mirror.test.ts`).
- Built: stripes thinner than 0.4 line widths are made up to three times as thick, or left out if that is not enough (`muscle-stripes.ts`). Of 2459 stretched muscles in six views of the library about 100 are left out.
- Built: of what other muscles leave, a piece under a tenth of its muscle is not drawn. In salamba-sarvangasana two slivers of the erectors stood beside the stretched trapezius; the erectors are now seen at
  the small of the back alone.
- Built: in 3D the two sides of a muscle along the spine stay apart as in a picture. Open: sheets inside the body at the nape and the seat (E13-21).
- Built: what other muscles leave of one is drawn if it is no crumb, and three whole stripes in a row are enough however long the muscle is (`muscle-patches.ts`, `muscle-stripes.ts`).

### E13-10 Stretched is long, working is loaded
- Goal: what an asana names as stretched is measured as longer, for the legs with the muscle paths of the OpenSim model of Rajagopal (MIT), for the trunk where the trial held.
- Files: `tests/library/muscles.test.ts`, `scripts/anatomy/`.
- Note: length cannot prove that a muscle works; that needs load. Those entries stay with two reviews and a source.
- Depends on: E13-01. Size: M.

### E13-11 The last look at the figures
- Goal: Astra and the lead look at every asana in every style from front and back; no open fault is left.
- Steps: the open list of 2027-01-01 goes first (45 of 462 Anatomy pictures with a small gap: belly in camatkarasana, some forearms, biceps in purvottanasana, calf in ardha-hanumanasana and others).
- Depends on: E13-02 to E13-10 and E13-13 to E13-19. Size: L (split by family).

### E13-12 Credit where it is due
- Goal: the app, the packages and the docs name BodyParts3D and its licence as it asks for.
- Files: `packages/engine/licenses`, `apps/studio/src/screens/settings/`.
- Proof: a test finds the credit in the built app.
- Depends on: E13-01. Size: S.

### E13-13 The trunk stays whole, and the head is in front or behind in every style
- Goal: no cut trunk (22 faults), no white crescent at the hip (3), and Solid and Outline agree about the head.
- Files: `packages/engine/src/render/body/interrupted.ts`, `body/precedence.ts`.
- Depends on: E13-02. Size: M. Proof: as E13-02.

### E13-14 No loose hooks, no far line that stops
- Goal: in Outline and Anatomy every line ends at another one or at the end of a limb. 31 faults.
- Files: `packages/engine/src/render/body/contour.ts`, `body/visibility.ts`.
- Open: supta-vajrasana from the top. The forearms are as deep as the trunk there, up to 0.0003 of the height, so one is drawn before it and one behind, and the
  right hand lies on the hip without its arm. To let the hand decide is no repair: it changes 35 pictures, and the bound arms of baddha-padmasana come out in front of the chest.
- Depends on: E13-13. Size: M. Proof: as E13-02.

### E13-15 Lines that do not run together, and the neck
- Goal: no blots where lines of Outline lie close (18), a clean neck at the head (12).
- Files: `packages/engine/src/render/body/`.
- Open: ardha-baddha-padmottanasana in Outline and Anatomy has a small beak in the line of the standing shin, where the left elbow comes near. The
  line gives way there for 3.6 of its widths. A larger least gap in `crowd.ts` (4 for 3.2) repairs it and changes 53 of 904 pictures, which have to be looked at.
- Depends on: E13-14. Size: M. Proof: as E13-02, at the size of a small figure too.

### E13-16 The hand-drawn line
- Goal: corners of a mat are not cut (9), lines have no kinks (7), the floor line reaches under the whole figure (5).
- Files: `packages/engine/src/render/hand.ts` and the floor line.
- Note: the default figure must look as it does, only without the faults (E5-22).
- Depends on: nothing. Size: M. Proof: as E13-02.

### E13-17 Gaps, crumbs, and lines across the head
- Goal: in the two stick styles no gap inside a limb, no crumb of a line (10), no line that crosses the head without a reason (6), no knobs at shoulder and hip (7).
- Files: `packages/engine/src/render/gaps.ts`, `render/head-crossings.ts`.
- Depends on: E13-16. Size: M. Proof: as E13-02.

### E13-18 One tone for one side
- Goal: hip and shoulder in Solid keep their tone when the view changes (15), and so does the shade of the head (2).
- Files: `packages/engine/src/render/body/`.
- Open: salabhasana-a in Solid from the front has a white notch under the left arm. The piece of the left thigh that looks out behind the waist is
  left out as a scrap, and the black trunk keeps no gap to it, so the paper shows. To draw the piece is no repair: it is a loose grey chip. To draw the black beginning of
  the thigh there is none either: it covers the thumb and does not fill the notch.
- Depends on: E13-13. Size: S. Proof: as E13-02.

### E13-19 Hands and feet as long as in people
- Goal: decide and make: hand 0.069 of the height (people 0.110), foot 0.123 (people 0.151 to 0.154). A stick figure may be shorter than life, a body may not.
- Files: `packages/engine/src/core/rig.ts` and the measures of the body.
- Note: changes where hands and feet stand in many asanas; together with the hip joints of E13-04, so that all figures are looked at once.
- Depends on: E13-04. Size: L (split: trial on 20 asanas, then all).

### E13-20 The drawing options in the engine
- Goal: line strength as one factor, left side grey or black, floor line on or off, lettering: as options of the engine with tests, for the Settings of E12-09.
- Files: `packages/engine/src/render/styles.ts`, `render/font.ts`.
- Steps: gaps and distances between lines follow the strength. The grey marks the left side of the body, not the far one, and Settings says so. A second font needs its letter widths and its place in PNG and PDF;
  the owner asked for a choice of font, so it is made, not left out.
- Depends on: E13-17. Size: L (split: lines, font).

### E13-21 In 3D no muscle lies inside the body
- Goal: in 3D every muscle that a picture shows lies on the body, also at the nape, the shoulders and the seat.
- Why: a sheet is laid on the rings of the trunk (`skin-rings.ts`), but the trunk is also built of pieces that reach out to the shoulder and hip joints (`girdles` in `core/body-pieces.ts`) and bulge over those
  rings. A picture lets a muscle show through such a bulge (`OWN_SKIN`, `NECK_SKIN` in `muscle-hiders.ts`), 3D does not. Measured: 15 % of the erectors of tadasana lie under the piece of the collar bones, up to
  0.024 of the height, since they reach up to the neck (E13-08); before that, 28 % of the trapezius of dhanurasana.
- Found: raised point by point, a patch and the ground round it came together, and the test against flicker failed. A bulge can begin like a wall, so one point went up and the next one did not, and in the steep
  face between them two sheets that lie a hair apart are one.
- Built: each strip has one height for all its sheets, nowhere steeper than two up for one along (`sheet-height.ts`), and 3D says how far its own faces lie over a place (`over-on.ts`). The test is as strict as it was.
- Files: `packages/three/src/scene.ts`, `packages/engine/src/render/body/muscle-sheets.ts`.
- Depends on: E13-04, E13-09. Size: M.

### E13-22 Muscles over any figure style
- Goal: the muscles are a layer that can lie over every figure style, in the picture and in 3D, and no longer a style of their own.
- Why: in the new Studio "Muscles" is a switch on the page of an asana and keeps the figure the teacher has chosen (E17-21). Today Anatomy is a style.
- Files: `packages/engine/src/render/`, `packages/three/src`, `packages/engine/golden`, `packages/cli`.
- Steps: done on `main`, because the drawing and its stored pictures change there. Anatomy as a name of a style goes in the same commit.
- Proof: for each style with and without the layer the figure is the same byte for byte where no muscle lies; pictures looked at.
- Depends on: E13-09. Size: S.
