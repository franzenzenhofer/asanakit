# How asanakit draws its figures: what is wrong or ugly

Date: 2027-01-01. Engine: commit 4f7ef147 is the last one that touches packages/engine. Nothing in the repository was changed.

## Result

- 179 faults in 16 groups: 22 wrong, 121 ugly, 36 tiny. One line is one asana in one view with one fault; the same asana can be in several groups.
- Most of the wrong ones are in Solid: whole arms and legs are missing (group 1).
- Every fault of Outline is in Anatomy too. Checked by pixels: in 250 of 250 pairs Anatomy has each dark pixel of Outline and no other. So "outline" below always means both.
- Blueprint uses the same bones and gaps as Stick and shares groups 8, 9 and 12. It has no faults of groups 6 and 7.

| Group | Styles | Wrong | Ugly | Tiny | Cause proved |
|---|---|---|---|---|---|
| 1. Solid: limbs are missing or float as fragments | Solid | 17 | 12 | 1 | yes |
| 2. Solid: trunk cut into boxes, steps, teeth and crumbs; Solid and Outline disagree | Solid, Outline, Anatomy | 2 | 17 | 3 | no |
| 3. Outline and Anatomy: near lines of two limbs run together into a blot | Outline, Anatomy | 0 | 16 | 2 | no |
| 4. Outline and Anatomy: loose ends, hooks and stubs inside the body | Outline, Anatomy | 0 | 16 | 8 | yes |
| 5. Outline and Anatomy: the far grey line stops in the middle of a limb | Outline, Anatomy | 0 | 6 | 1 | yes |
| 6. Hand-drawn props: corners of mat and wall are cut off, edges lean | all but Blueprint | 0 | 9 | 0 | yes |
| 7. Hand line: straight facets with kinks instead of a soft wave | all but Blueprint | 0 | 3 | 4 | partly |
| 8. Stick and Blueprint: too many gaps, or parallel lines that run together | Stick, Blueprint | 2 | 7 | 1 | yes |
| 9. Stick: the rule for a limb across the head differs from picture to picture | Stick, Blueprint | 1 | 4 | 1 | no |
| 10. Solid: the tone of the left hip and shoulder changes with the camera | Solid | 0 | 15 | 0 | no |
| 11. Outline and Anatomy: where neck and head meet | Outline, Anatomy | 0 | 5 | 7 | no |
| 12. Stick and Blueprint: shoulder and hip girdle seen from the end | Stick, Blueprint | 0 | 2 | 5 | no |
| 13. Floor line is the edge of a mat and ends under the figure | all | 0 | 4 | 1 | no |
| 14. Solid: white crescent between far thigh and hip | Solid | 0 | 3 | 0 | no |
| 15. Solid: shade of the head breaks into a loose dark grey piece | Solid | 0 | 1 | 1 | no |
| 16. Proportion: hips too wide, hands and feet too small | all | 0 | 1 | 1 | yes |

## What to repair first

1. Group 1, missing and floating limbs in Solid. The only group where a teacher would read a different body.
2. Group 2, the cut trunk in Solid, and the head that Solid shows and Outline hides.
3. Groups 4 and 5, loose hooks and far lines that stop, in Outline and Anatomy. Small rules in two files, both proved.
4. Groups 6 and 7, mat corners and kinks. One file, and seen in nearly every picture of the default style.
5. Groups 8 and 9, gaps and head crossings in Stick and Blueprint: the default style, with three pictures that cannot be read (pindasana, marichyasana-d, halasana from the back).

## The faults

Pictures are in drawing/. Each is an enlargement with up to four figures; the blue label names asana, view and style. Some cells are cut at the right edge: that is the enlargement, not a fault.

### 1. Solid: limbs are missing or float as fragments

Source: `packages/engine/src/render/body/figures.ts (NARROWEST 1.5)`, `packages/engine/src/render/body/scraps.ts (RIM, SMALLEST)`, `packages/engine/src/render/body/interrupted.ts`, `packages/engine/src/render/body/tips.ts`

Cause: A strip of a far limb narrower than 1.5 gaps is dropped, even if it is the only thing that shows the limb. A hand or foot has a lower limit, so it stays alone after its limb is gone.

Evidence for the cause: PROVED in a clone: with NARROWEST 0.2 and/or RIM and SMALLEST 0 the missing parts come back in ustrasana back, halasana three-quarter, marichyasana-c back and anjaneyasana (drawing/x1.png). These values are a proof, not the repair: they also bring back thin strips. In garudasana they change little, so there most of the forearm is really hidden by the other arm.

Test to write: For every pose and camera: (a) a hand or foot is drawn only if a piece of its own limb touches it or the limb is hidden as a whole; (b) no limb of which Outline shows a line longer than half its length is absent in Solid. Start with the 34 picture pairs listed under "Machine check".

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| ustrasana | solid | back | wrong | both legs and the hips are missing; the trunk ends as a box in the air. Outline shows both legs | drawing/z25.png |
| parsvottanasana | solid | back | wrong | both bent arms beside the legs are missing; Outline shows them | drawing/z34.png |
| urdhva-dhanurasana | solid | back | wrong | both shins are missing; two small teeth hang under the shoulders | drawing/z34.png |
| supta-padangusthasana | solid | back | wrong | the raised leg is missing, only its foot floats beside the hand | drawing/z36.png |
| baddha-padmasana | solid | default | wrong | both hands float beside the hips, their forearms are missing | drawing/z37.png |
| anjaneyasana | solid | default | wrong | grey hand with a cut end floats beside the near hand, its arm is missing | drawing/z01.png |
| hanumanasana | solid | default | wrong | the same floating grey hand | drawing/z30.png |
| high-lunge | solid | default | wrong | the same floating grey hand | drawing/z30.png |
| janu-sirsasana-a | solid | default | wrong | left hand missing at the end of its arm, a grey piece of foot floats | drawing/z01.png |
| parivrtta-trikonasana | solid | default | wrong | toes of the front foot missing, a step at the ankle | drawing/z02.png |
| uttanasana | solid | default | wrong | shins end as a spike behind the forearm, the foot is missing | drawing/z02.png |
| halasana | solid | three-quarter | wrong | stump of the far thigh floats, its shin and the left hand are missing | drawing/z22.png |
| utthita-trikonasana | solid | side | wrong | one black limb ends as a spike in the air; the front foot, which Outline shows, is missing | drawing/z22.png |
| astavakrasana | solid | side | wrong | far hand missing, trunk in four pieces | drawing/z21.png |
| marichyasana-c | solid | back | wrong | right hand missing, the forearm ends as a pill | drawing/z23.png |
| lolasana | solid | default | wrong | the whole far arm is missing; Outline shows it | drawing/z33.png |
| yoga-mudra | solid | default | wrong | right forearm and hand behind the back are missing; the upper arm ends as a ball | drawing/z38.png |
| ustrasana | solid | three-quarter | ugly | far arm in two fragments, upper arm and hand, no forearm | drawing/z25.png |
| urdhva-dhanurasana | solid | front | ugly | both arms beside the legs are missing | drawing/z35.png |
| ardha-matsyendrasana | solid | front | ugly | the right arm behind the back is missing | drawing/z36.png |
| baddha-utthita-parsvakonasana | solid | side | ugly | right forearm and the bound left hand are missing | drawing/z37.png |
| janu-sirsasana-b | solid | default | ugly | stretched leg is a wedge under the belly and a loose foot | drawing/z30.png |
| parsva-sukhasana | solid | default | ugly | a grey piece of foot floats under the knee | drawing/z30.png |
| garudasana | solid | default | ugly | black piece of hand beside the grey hand with nothing that leads to it | drawing/z04.png |
| garudasana | solid | front | ugly | black foot missing, the shin ends as a spike; Outline shows the toes | drawing/z27.png |
| parsva-bakasana | solid | default | ugly | black piece of foot without a shin | drawing/z11.png |
| paschimottanasana | solid | default | ugly | grey sliver beside the belly | drawing/z12.png |
| jathara-parivartanasana | solid | default | ugly | far leg ends as a spike halfway | drawing/z33.png |
| upavistha-konasana | solid | default | ugly | feet are wedges | drawing/z12.png |
| supta-gomukhasana | solid | default | tiny | fingers beside the feet are cut to slivers | drawing/z38.png |

### 2. Solid: trunk cut into boxes, steps, teeth and crumbs; Solid and Outline disagree

Source: `packages/engine/src/render/body/interrupted.ts`, `packages/engine/src/render/body/remainder.ts`, `packages/engine/src/render/body/filled-crotch.ts`, `packages/engine/src/render/body/crotch.ts`, `packages/engine/src/render/body/precedence.ts`

Cause: The gap of each limb is taken out of the trunk on its own, and the head lies over or under the trunk as a whole by one depth number.

Evidence for the cause: By reading the code; no experiment.

Test to write: Same pose and camera: the head is visible in Solid exactly where it is in Outline. No trunk piece smaller than half a hand. Between two thighs the seat is a curve, never one straight edge wider than a thigh.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| halasana | solid | back | wrong | the head shows between the feet; Outline shows no head | drawing/z20.png |
| halasana | solid | front | wrong | the head shows as scalloped dark pieces; Outline hides it | drawing/z20.png |
| kukkutasana | solid | default | ugly | seat is one straight edge between the arms | drawing/z03.png |
| tittibhasana | solid | default | ugly | seat is one straight edge; the trunk looks like a box | drawing/z03.png |
| kukkutasana | outline | default | ugly | the same straight seat | drawing/z03.png |
| tittibhasana | outline | default | ugly | the same straight seat | drawing/z03.png |
| ananda-balasana | outline | default | ugly | straight seat with two hard corners | drawing/z29.png |
| garbha-pindasana | outline | default | ugly | straight seat with two hard corners | drawing/z31.png |
| setu-bandhasana | solid | default | ugly | square notch at the hip | drawing/z05.png |
| supta-virasana | solid | default | ugly | teeth at both knees | drawing/z05.png |
| sukhasana | solid | default | ugly | crumbs and a grey bar under the hip | drawing/z04.png |
| parsva-sukhasana | solid | default | ugly | grey strip across the black seat | drawing/z30.png |
| urdhva-hastasana | solid | default | ugly | grey strip from the far thigh across the black crotch | drawing/z29.png |
| natarajasana | solid | back | ugly | grey strip and steps at the crotch, a horn at the hip | drawing/z40.png |
| bakasana | solid | front | ugly | spiky crumbs at the shoulders, a step at the thigh | drawing/z21.png |
| marichyasana-b | solid | default | ugly | fingertips cut flat, a notch in the far leg | drawing/z06.png |
| marichyasana-c | solid | default | ugly | notch in the folded belly | drawing/z06.png |
| virasana | solid | default | ugly | thigh ends as a hook at the hand, a splinter at the other knee | drawing/z26.png |
| ardha-matsyendrasana | solid | front | ugly | round knob in the lap, trunk in pieces | drawing/z36.png |
| supta-padangusthasana | solid | back | tiny | horn beside the neck | drawing/z36.png |
| malasana | solid | default | tiny | small tooth at the seat | drawing/z09.png |
| virabhadrasana-b | solid | side | tiny | small step at the front hip | drawing/z39.png |

### 3. Outline and Anatomy: near lines of two limbs run together into a blot

Source: `packages/engine/src/render/body/crowd.ts (withoutCrowds)`

Cause: Two lines nearer than about one line width fill up and become a wedge or a knob.

Evidence for the cause: By reading: the rule thins out lines of one limb or of limb and trunk, never of a left and a right limb, and never the edge. Switching it off changed nothing visible in uttanasana, so it does not help there today.

Test to write: In the rendered picture no stroke is wider than 1.8 line widths over a length of more than 3 line widths.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| uttanasana | outline | default | ugly | shins are one black wedge | drawing/z02.png |
| urdhva-dhanurasana | outline | front | ugly | outer line of both legs is double as thick, because the arm fills it | drawing/z35.png |
| paschimottanasana | outline | default | ugly | wedge between belly and far leg | drawing/z12.png |
| upavistha-konasana | outline | default | ugly | blots at both armpits | drawing/z12.png |
| upavistha-konasana | outline | front | ugly | forearm and leg lines double beside each foot | drawing/z27.png |
| tittibhasana | outline | default | ugly | blots at both armpits | drawing/z03.png |
| padmasana | outline | default | ugly | dark wedges between arm and waist | drawing/z09.png |
| supta-virasana | outline | default | ugly | dark wedges beside the thighs | drawing/z05.png |
| prasarita-padottanasana-d | outline | default | ugly | shins are blobs at the forearms | drawing/z11.png |
| parsva-bakasana | outline | default | ugly | dark wedge between arm and thigh | drawing/z11.png |
| agnistambhasana | outline | default | ugly | dark wedge at the right side of the waist | drawing/z14.png |
| sukhasana | outline | default | ugly | dark wedges beside the waist | drawing/z04.png |
| bhujapidasana | outline | default | ugly | forearm and shin fill up beside the head; filled triangle at the armpit | drawing/z31.png |
| yoga-mudra | outline | default | ugly | hand on the back fills up | drawing/z38.png |
| garudasana | outline | front | ugly | toes behind the shin are a black blob | drawing/z27.png |
| baddha-utthita-parsvakonasana | outline | side | ugly | bound hand is a grey blob, forearm double | drawing/z37.png |
| malasana | outline | default | tiny | knobs at the armpits | drawing/z09.png |
| supta-padangusthasana | outline | back | tiny | arm and waist fill up at the left elbow | drawing/z36.png |

### 4. Outline and Anatomy: loose ends, hooks and stubs inside the body

Source: `packages/engine/src/render/body/contour.ts (LEAST_CREASE, LEAST_LOOSE_CREASE, LEAST_ALONE)`, `packages/engine/src/render/body/mend.ts`, `packages/engine/src/render/body/strand.ts`

Cause: A crease longer than 4 line widths (8 if loose) stays, even if it ends nowhere and says nothing. One free end of a crease, as at an armpit or a groin, is a convention of the style and is not counted here.

Evidence for the cause: PROVED for the hooks: with the three limits of contour.ts at 30 line widths the hooks in marichyasana-b, marichyasana-c and eka-pada-koundinyasana-i are gone (drawing/x3.png). That value also takes good lines away, so the rule has to ask whether the line ends at another one, not only how long it is.

Test to write: Every line that starts and ends nowhere is an error; a line with one free end may not turn by more than 60 degrees in its last 6 line widths.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| marichyasana-b | outline | default | ugly | free hook in the trunk for the knee behind the arm | drawing/z06.png |
| marichyasana-c | outline | default | ugly | free arc on the chest | drawing/z06.png |
| marichyasana-c | outline | back | ugly | hand is open, two stubs beside it | drawing/z23.png |
| eka-pada-koundinyasana-i | outline | default | ugly | hook in the belly | drawing/z28.png |
| gomukhasana | outline | default | ugly | stub at the right armpit; forearm ends loose behind the neck | drawing/z28.png |
| gomukhasana | outline | three-quarter | ugly | squiggle at the knee | drawing/z23.png |
| svarga-dvijasana | outline | default | ugly | bound hand is a scribble with a loose triangle | drawing/z28.png |
| utthita-hasta-padangusthasana | outline | default | ugly | four free ends in hip and chest, buttock line ends open | drawing/z26.png |
| urdhva-padmasana | outline | default | ugly | five free ends in the lap | drawing/z31.png |
| bakasana | outline | front | ugly | stubs at the head, hooks at both shoulders | drawing/z21.png |
| astavakrasana | outline | side | ugly | free lines in the trunk | drawing/z21.png |
| astavakrasana | outline | front | ugly | line under the head ends as a hook in the trunk; stub at the armpit | drawing/z40.png |
| garudasana | outline | back | ugly | free dash at the crotch | drawing/z39.png |
| paschimottanasana | outline | three-quarter | ugly | hook at the elbow | drawing/z24.png |
| ardha-navasana | outline | default | ugly | scribble for the hands behind the head | drawing/z10.png |
| garbha-pindasana | outline | default | ugly | left forearm and right knee end loose | drawing/z31.png |
| garudasana | outline | front | tiny | elbow line ends as a hook | drawing/z27.png |
| ardha-matsyendrasana | outline | front | tiny | elbow line ends as a hook; loose stub under the chin | drawing/z36.png |
| urdhva-dhanurasana | outline | back | tiny | two stubs on the ribs | drawing/z34.png |
| supta-padangusthasana | outline | back | tiny | stub at the waist, free line beside the chin | drawing/z36.png |
| ananda-balasana | outline | default | tiny | doubled ends at both groins | drawing/z29.png |
| janu-sirsasana-a | outline | default | tiny | free line beside the neck | drawing/z01.png |
| sukhasana | outline | default | tiny | open corner at the shin | drawing/z04.png |
| lolasana | outline | default | tiny | knee line ends as a hook | drawing/z33.png |

### 5. Outline and Anatomy: the far grey line stops in the middle of a limb

Source: `packages/engine/src/render/body/visibility.ts (BESIDE 0.4)`

Cause: A far line nearer than 0.4 line widths to a near one is dropped. Where the two lines come together slowly, the far one ends with a step.

Evidence for the cause: PROVED: with BESIDE 0 the grey line in halasana and utkatasana runs on to the foot and to the wrist (drawing/x3.png). crowd.ts is NOT the cause: switching it off left the lines as they were (drawing/x2.png).

Test to write: A far line that runs beside a near one ends at a joint, or the whole stretch between two joints is drawn or left out.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| halasana | outline | default | ugly | far leg stops at the knee | drawing/z10.png |
| utkatasana | outline | default | ugly | far arm stops before the wrist, far thigh before the knee | drawing/z10.png |
| purvottanasana | outline | default | ugly | far leg stops halfway | drawing/z10.png |
| ardha-navasana | outline | default | ugly | far leg stops halfway | drawing/z10.png |
| setu-bandhasana | outline | default | ugly | inner line of the far leg stops at the shin | drawing/z05.png |
| uttanasana | outline | default | ugly | far leg is a short grey piece | drawing/z02.png |
| jathara-parivartanasana | outline | default | tiny | far leg stops before the foot | drawing/z33.png |

### 6. Hand-drawn props: corners of mat and wall are cut off, edges lean

Source: `packages/engine/src/render/hand.ts (drawnPolygon, PEN.streamline 0.45)`

Cause: The whole outline is one movement of the pen, and the pen smooths its way, so it takes the corner early. The first corner is sharp and the others are not. Blueprint is right, because it is ruled.

Evidence for the cause: PROVED: with streamline 0 all four corners of the mat in padmasana are where they belong (drawing/x2.png). The same value changes every other hand line, so the repair is to draw each side as a stroke of its own.

Test to write: Each corner of a hand-drawn polygon lies within 1.5 line widths of the corner of the prop.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| padmasana | stick | default | ugly | three of four corners of the mat cut | drawing/x2.png |
| sukhasana | outline | default | ugly | top right corner cut | drawing/z04.png |
| agnistambhasana | stick, outline, solid | default | ugly | top right corner cut in all three, top left in Solid too | drawing/z14.png |
| savasana | stick | default | ugly | long edges of the mat lean and bend | drawing/z07.png |
| parsva-bakasana | outline | default | ugly | mat corner cut | drawing/z11.png |
| baddha-padmasana | solid, outline | default | ugly | top left corner cut in Solid, top right in both | drawing/z37.png |
| garbha-pindasana | stick, outline | default | ugly | top right corner cut | drawing/z32.png |
| gomukhasana | outline | default | ugly | top right corner cut | drawing/z28.png |
| viparita-karani | stick | default | ugly | the edges of the block under the hips are cut at one side | drawing/z40.png |

### 7. Hand line: straight facets with kinks instead of a soft wave

Source: `packages/engine/src/render/hand.ts (SAMPLES 8, WANDER 0.018, markRound)`

Cause: Eight points are each moved by their own amount and joined with straight pieces. A hand makes one or two slow bends.

Evidence for the cause: Partly PROVED: SAMPLES 24 makes more and smaller kinks, not a wave (drawing/x2.png). So the noise of each point, independent of its neighbours, is the cause.

Test to write: Along one stroke the sideways offset changes its direction at most three times, and no two neighbouring pieces turn by more than about 4 degrees.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| adho-mukha-svanasana | stick | default | ugly | near leg has visible kinks beside the smooth far one | drawing/z07.png |
| savasana | stick | default | ugly | legs wobble | drawing/z07.png |
| urdhva-dhanurasana | stick | default | ugly | far leg has steps | drawing/z13.png |
| kukkutasana | stick | default | tiny | arms bend where no joint is | drawing/z32.png |
| bhujapidasana | stick | default | tiny | forearms look bent between elbow and wrist | drawing/z32.png |
| halasana | stick | back | tiny | both legs bend below the hip | drawing/z39.png |
| kukkutasana | stick (and every hand style) | default | tiny | the head has a small corner at 3 o clock, where its ring begins and ends | drawing/z32.png |

### 8. Stick and Blueprint: too many gaps, or parallel lines that run together

Source: `packages/engine/src/render/gaps.ts (PIECE 2, TOUCHING, TAKEN)`

Cause: A piece as short as two line widths may stand alone between two gaps.

Evidence for the cause: PROVED for the crumbs: with PIECE 8 they are gone in pindasana, yoga-mudra and baddha-utthita-parsvakonasana (drawing/x4.png). The tangle in marichyasana-d stays, because there the lines lie on each other.

Test to write: No piece between two gaps is shorter than 4 line widths; at most two gaps in one bone.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| pindasana | stick | default | wrong | four crumbs and a black clump; the legs cannot be followed | drawing/z08.png |
| marichyasana-d | stick | default | wrong | spine, thigh, shin and left arm are one black tangle | drawing/z08.png |
| yoga-mudra | stick | default | ugly | shin in three pieces, a splinter at the hand | drawing/z26.png |
| baddha-utthita-parsvakonasana | stick | default | ugly | the bound arm is a loose V under the thigh | drawing/z08.png |
| triang-mukha-eka-pada-paschimottanasana | stick | default | ugly | far leg in four pieces; the folded leg is one thick line | drawing/z32.png |
| garbha-pindasana | stick | default | ugly | grey elbow is a loose filled wedge; black arm fills up | drawing/z32.png |
| kukkutasana | stick | default | ugly | both arms cut twice; one end round, the others flat | drawing/z32.png |
| paschimottanasana | stick | default | ugly | far leg in three pieces, one of them a stub at the head | drawing/z08.png |
| parsvottanasana | stick | default | ugly | arm is a wedge | drawing/z13.png |
| bhujapidasana | stick | default | tiny | right foot begins with a cut corner at the head | drawing/z32.png |

### 9. Stick: the rule for a limb across the head differs from picture to picture

Source: `packages/engine/src/render/head-crossings.ts`

Cause: In some pictures the head ring is cut at the arm, in others arm and ring cross uncut, black on black.

Evidence for the cause: NOT proved: changing ALONG and MOST left padahastasana, parsvottanasana and anjaneyasana as they were. The module decides head crossings; which of its conditions keeps these three out was not found.

Test to write: Every limb in front of the head cuts the ring on both sides, in every pose; one gap rule for all.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| halasana | stick | back | wrong | the ring is left as a loose cap and two horns; it is no head any more | drawing/z39.png |
| urdhva-dhanurasana | stick | default | ugly | arm runs through the ring, both whole | drawing/z13.png |
| anjaneyasana | stick | default | ugly | the same | drawing/z13.png |
| padahastasana | stick | default | ugly | the same | drawing/z13.png |
| parsvottanasana | stick | default | ugly | the same | drawing/z13.png |
| adho-mukha-svanasana | stick | default | tiny | here the ring is cut: the other rule | drawing/z07.png |

### 10. Solid: the tone of the left hip and shoulder changes with the camera

Source: `packages/engine/src/render/body/pile.ts`, `packages/engine/src/render/body/precedence.ts`, `packages/engine/src/render/body/limbs.ts`

Cause: If the limb lies over the trunk, its whole round joint is a grey disc on the black trunk. If it lies under, a black cap sits on the grey limb. So the two halves of a symmetrical asana differ, and front and back of the same asana differ too.

Evidence for the cause: By reading the code; no experiment.

Test to write: The border of grey and black at hip and shoulder is at the same place of the limb in every view, for example across the limb at one joint radius from the joint.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| padmasana | solid | default | ugly | grey disc at the left hip | drawing/z09.png |
| sukhasana | solid | default | ugly | grey disc at the left hip | drawing/z04.png |
| malasana | solid | default | ugly | grey disc at the left hip | drawing/z09.png |
| agnistambhasana | solid | default | ugly | grey disc at the left hip | drawing/z14.png |
| parsva-sukhasana | solid | default | ugly | grey discs at hip and shoulder | drawing/z30.png |
| tittibhasana | solid | default | ugly | grey half disc at the seat | drawing/z03.png |
| kukkutasana | solid | default | ugly | grey disc at the left shoulder | drawing/z03.png |
| upavistha-konasana | solid | default | ugly | halves differ | drawing/z12.png |
| prasarita-padottanasana-d | solid | default | ugly | hip black, shoulder grey in one picture | drawing/z11.png |
| supta-virasana | solid | default | ugly | black cap on the left thigh | drawing/z05.png |
| urdhva-hastasana | solid | default | ugly | hip a grey disc, shoulder a black cap | drawing/z29.png |
| urdhva-dhanurasana | solid | back | ugly | hip a black cap, shoulder a grey disc | drawing/z34.png |
| urdhva-dhanurasana | solid | front | ugly | hip a grey disc here, a black cap from the back | drawing/z35.png |
| paschimottanasana | solid | back | ugly | shoulder a black cap, seat a grey disc | drawing/z35.png |
| ardha-matsyendrasana | solid | front | ugly | loose grey quarter disc at the left hip | drawing/z36.png |

### 11. Outline and Anatomy: where neck and head meet

Source: `packages/engine/src/render/body/rim.ts`, `packages/engine/src/render/body/outlined.ts`, `packages/engine/src/render/head.ts`, `packages/engine/src/render/hand.ts (PRESSED 0.75)`

Cause: Neck lines end with a round cap on or inside the ring of the head. The head line is 75 of 100 parts as wide as the line of the body.

Evidence for the cause: By reading the code; the thinner head line follows from PRESSED 0.75.

Test to write: A neck line ends within half a line width of the outer edge of the ring; head and body line have the same width.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| urdhva-hastasana | outline | default | ugly | the trunk lies over the chin with a small arch, a collar | drawing/z29.png |
| setu-bandhasana | outline | default | ugly | scalloped opening at the chin | drawing/z05.png |
| marichyasana-c | outline | back | ugly | scalloped opening at the neck | drawing/z23.png |
| vrksasana | outline | front | ugly | the ring is cut by the arms and ends with caps beside them | drawing/z39.png |
| parsvottanasana | outline | back | ugly | neck is a loose corner between the legs | drawing/z34.png |
| anjaneyasana | outline | default | tiny | knobs on the ring | drawing/z01.png |
| janu-sirsasana-a | outline | default | tiny | neck line ends inside the face | drawing/z01.png |
| kukkutasana | outline | default | tiny | knobs on the ring | drawing/z03.png |
| tittibhasana | outline | default | tiny | knobs on the ring | drawing/z03.png |
| padmasana | outline | default | tiny | knobs on the ring | drawing/z09.png |
| utkatasana | outline | default | tiny | knobs on the ring | drawing/z10.png |
| bhujapidasana | outline | default | tiny | knobs on the ring | drawing/z31.png |

### 12. Stick and Blueprint: shoulder and hip girdle seen from the end

Source: `packages/engine/src/render/bones.ts`, `packages/engine/src/render/bone-lines.ts`

Cause: The short line from the spine to the shoulder or hip is drawn even if it points almost at the viewer. It becomes a knob or a spur.

Evidence for the cause: By reading the code; no experiment.

Test to write: A girdle bone seen shorter than 2 line widths is not drawn, and the limb begins at the spine.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| adho-mukha-svanasana | stick | default | ugly | spur at the shoulder | drawing/z07.png |
| bitilasana | stick | default | ugly | triangle above the spine at the shoulder | drawing/z07.png |
| ardha-purvottanasana | stick | default | tiny | knob at the hip | drawing/z07.png |
| anjaneyasana | stick | default | tiny | spur at the hip | drawing/z13.png |
| urdhva-dhanurasana | stick | default | tiny | knobs at shoulder and hip | drawing/z13.png |
| triang-mukha-eka-pada-paschimottanasana | stick | default | tiny | knob beside the shoulder | drawing/z32.png |
| viparita-karani | stick | default | tiny | knob at the hip | drawing/z40.png |

### 13. Floor line is the edge of a mat and ends under the figure

Source: `packages/engine/src/props/mat.ts`, `packages/engine/src/render/props.ts`

Cause: Seen along its plane the mat is one line as long as the mat is wide. Arms and legs reach past it.

Evidence for the cause: By reading the code: 134 of 154 poses have a mat as their floor. props/ground.ts, which always reaches past the figure, exists.

Test to write: In a view from the front or the back the floor line reaches at least half a head past the figure on both sides.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| upavistha-konasana | outline | front | ugly | line ends under the thighs; Stick hides it completely | drawing/z27.png |
| savasana | outline | front | ugly | line ends under the forearms | drawing/z40.png |
| astavakrasana | outline | front | ugly | line begins under the near hand, the legs hang over nothing | drawing/z40.png |
| ardha-matsyendrasana | solid, outline | front | ugly | line begins under the shin | drawing/z36.png |
| upavistha-konasana-b | outline | default | tiny | short line under the seat only | drawing/z31.png |

### 14. Solid: white crescent between far thigh and hip

Source: `packages/engine/src/render/body/figures.ts`, `packages/engine/src/render/body/interrupted.ts`

Cause: The gap is meant for two parts of one tone. Here grey meets black, so the leg looks cut off.

Evidence for the cause: By reading the code; no experiment.

Test to write: No gap where the two sides have different tones and the parts belong to one joint.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| anjaneyasana | solid | default | ugly | far thigh is cut off the hip | drawing/z01.png |
| hanumanasana | solid | default | ugly | the same | drawing/z30.png |
| high-lunge | solid | default | ugly | the same | drawing/z30.png |

### 15. Solid: shade of the head breaks into a loose dark grey piece

Source: `packages/engine/src/render/head.ts`, `packages/engine/src/render/body/interrupted.ts`

Cause: The shade is cut by the arm, and no gap parts arm and head.

Evidence for the cause: By reading the code; no experiment.

Test to write: The shade is one piece, or none.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| paschimottanasana | solid | side | ugly | dark grey triangle below the arm | drawing/z24.png |
| ustrasana | solid | three-quarter | tiny | dark grey piece of head under the shoulder | drawing/z25.png |

### 16. Proportion: hips too wide, hands and feet too small

Source: `packages/engine/src/core/rig.ts`, `packages/engine/src/core/body.ts`

Cause: This is in every picture with a body. It is listed once per style group and not once per asana.

Evidence for the cause: MEASURED, see "Proportion".

Test to write: Landmarks of tadasana within 10 of 100 parts of the reference, except where the style wants a slender figure.

| Asana | Style | View | Severity | What | Picture |
|---|---|---|---|---|---|
| urdhva-hastasana | outline, solid, anatomy | default | ugly | hips as wide as the shoulders, hips stand out like handles | drawing/z29.png |
| savasana | stick | default | tiny | hand line is half as long as a hand | drawing/z07.png |

## Seen on the contact sheets only

These looked doubtful but were not enlarged, so they are NOT counted above. The names show where to look when a group is repaired.

| Asana | View | Picture |
|---|---|---|
| garudasana | side | drawing/garudasana.side.solid.png |
| padmasana | side | drawing/padmasana.side.solid.png |
| savasana | back | drawing/savasana.back.solid.png |
| gomukhasana | front | drawing/gomukhasana.front.solid.png |
| janu-sirsasana-c | default | drawing/janu-sirsasana-c.default.solid.png |
| chaturanga-dandasana | default | drawing/chaturanga-dandasana.default.solid.png |
| phalakasana | default | drawing/phalakasana.default.solid.png |
| phalakasana | default | drawing/phalakasana.default.stick.png |
| forearm-plank | default | drawing/forearm-plank.default.solid.png |
| virabhadrasana-a | default | drawing/virabhadrasana-a.default.solid.png |
| virabhadrasana-c | default | drawing/virabhadrasana-c.default.solid.png |
| sirsasana | side | drawing/sirsasana.side.solid.png |
| sirsasana | front | drawing/sirsasana.front.solid.png |
| samasthiti | default | drawing/samasthiti.default.outline.png |
| tadasana | default | drawing/tadasana.default.outline.png |
| skandasana | default | drawing/skandasana.default.outline.png |
| padangusthasana | default | drawing/padangusthasana.default.outline.png |
| krounchasana | default | drawing/krounchasana.default.outline.png |
| baddha-konasana | default | drawing/baddha-konasana.default.outline.png |
| natarajasana | back | drawing/natarajasana.back.outline.png |
| parivrtta-parsvakonasana | default | drawing/parivrtta-parsvakonasana.default.outline.png |
| ubhaya-padangusthasana | default | drawing/ubhaya-padangusthasana.default.outline.png |
| salamba-sarvangasana | side | drawing/salamba-sarvangasana.side.outline.png |
| utthita-trikonasana | back | drawing/utthita-trikonasana.back.outline.png |
| marichyasana-a | default | drawing/marichyasana-a.default.outline.png |
| supta-kurmasana | default | drawing/supta-kurmasana.default.outline.png |
| pindasana | default | drawing/pindasana.default.outline.png |
| navasana | default | drawing/navasana.default.stick.png |
| ustrasana | front | drawing/ustrasana.front.stick.png |
| parivrtta-trikonasana | three-quarter | drawing/parivrtta-trikonasana.three-quarter.stick.png |
| viparita-karani | default | drawing/viparita-karani.default.anatomy.png |
| anantasana | default | drawing/anantasana.default.stick.png |

## Not faults

- Solid in strict profile shows no far limb when it lies exactly behind the near one. That is hidden, not missing.
- Hands that point at the viewer are dots in Stick (bakasana front); legs that point at the viewer are short (savasana and paschimottanasana front).
- Grey means the left side of the body, not the far side. In a view where the left side is near, the near limb is grey. That is how the engine is built.
- One free end of a line at an armpit or a groin is the convention of Outline.

## Machine check for missing parts

For all 250 pairs of Solid and Outline: Outline ink that is more than 14 pixels away from any Solid ink, in pieces of at least 150 pixels (pictures of 900 x 900). 34 pairs have some. The seven with the most: ustrasana back 11705 pixels, parsvottanasana back 4669, urdhva-dhanurasana back 3308, urdhva-dhanurasana front 1601, paschimottanasana back 1403, supta-padangusthasana back 1230, ardha-matsyendrasana front 1121. At the lower end some hits are mat corners that the pen cuts differently in each style (for example baddha-konasana-a). A limb missing close beside another one is not found this way: lolasana is such a case, seen by eye. The same rule can be the test for group 1.

## Drawing options for the user

| Option | Token in styles.ts | What would break or is needed | Advice |
|---|---|---|---|
| Line strength | Yes, three: `figure.strokeWidth`, `head.strokeWidth`, `props.strokeWidth`. No CLI flag | One factor must move all three. `gaps.ts` decides with the pen of the style and only widens its gaps up to a third of a piece. Limits in `crowd.ts` and `contour.ts` are in line widths, so Outline drops other lines. `lines-on-floor.ts` assumes a thin pen. `contentBounds` in `scene.ts` ignores the line width, so very thick lines can leave the picture. The 3D figure reads `strokeWidth` too | Offer as thin, normal, strong; test the gaps at each step |
| Grey for the left side on or off | Yes: `figure.strokeLeft`; off means the same value as `stroke`. CLI has `--left-color` | In profile nobody can tell left from right. Solid needs gaps where today the tone parts two limbs (`body/tips.ts`, soles and palms). Joints and 3D follow | Offer. Call it "left side grey": the engine does not grey the far side |
| Font | Yes: `text.fontFamily`, `annotation.fontFamily` | Line breaks use the letter widths of Source Sans 3 only (`font-widths.ts`). PNG and PDF load no system font (`packages/cli/src/raster.ts`) | Do not offer |
| Floor line | No token for on or off. The floor is a prop of the pose (mat or ground); only its stroke is a token | Needs a render option that leaves out surfaces. Changes `contentBounds`, so the figure changes its size on a sheet, and the common ground of a row. Floor line tests | Offer, after group 13 |
| Side letters (L, R) | No, nothing found in the engine | New token and option. Needs free places beside hand and foot, room in `contentBounds`, and the right letter in mirrored poses | Offer later, as a teaching mark |

This was read in the code. No option was tried.

## Proportion

Does the figure match an average adult? In height of hip, knee and shoulder yes. In hips, hands, feet, arms and waist no.

Measured from the landmarks of tadasana, as parts of the standing height. Reference: means of ANSUR II, 4082 men (mean height 1756.2 mm) and 1986 women (1628.5 mm), computed from the public tables.

| Measure | Figure | Men | Women | Judgement |
|---|---|---|---|---|
| Head breadth | .094 | .088 | .091 | good |
| Head depth | .101 | .114 | .117 | a little small |
| Shoulder height | .806 | .820 | .820 | good |
| Shoulder joints, against biacromial breadth | .204 | .237 | .224 | narrow; not quite the same landmark |
| Outer shoulder breadth | .259 | .291 | .277 | narrow |
| Outer hip breadth | .259 | .197 | .217 | 19 to 32 percent too wide (.259/.217 and .259/.197) |
| Shoulders to hips | 1.00 | 1.48 | 1.27 | wrong relation |
| Upper arm | .168 | .191 | .191 | short |
| Forearm | .148 | .153 | .148 | good |
| Hand | .069 | .110 | .111 | 37 to 38 percent too short |
| Arm span | .976 | 1.033 | 1.020 | short, mostly the hand |
| Hip joint, against trochanterion height | .531 | .513 | .519 | good |
| Knee height | .281 | .278 | .276 | good |
| Foot length | .123 | .154 | .151 | 19 to 20 percent too short |
| Waist breadth | .139 | .186 | .184 | slender |
| Chest depth | .108 | .145 | .152 | slender |

Head height of the figure is .127. The two tables have no direct measure for it, so it is not judged.

Advice: bring hips, hands and feet near the reference. Keep the slender waist and limbs: that is the look of the style.

Sources, both read as data:

- https://tools.openlab.psu.edu/publicData/ANSUR_II_MALE_Public.csv
- https://tools.openlab.psu.edu/publicData/ANSUR_II_FEMALE_Public.csv
- linked from https://www.openlab.psu.edu/ansur2/

These are people of the US Army, so they are fitter and younger than the average adult.

## How it was done

- 1250 pictures of 900 x 900 from the CLI, from source: 154 asanas x 5 styles in the default view (770), and 24 asanas x 4 views x 5 styles (480). The front view was added to the three that were asked for.
- All 1250 were looked at on contact sheets. Doubtful ones were enlarged to about twice their size or more; every fault above was seen enlarged.
- Causes marked PROVED were tried in a copy of the packages in the scratch folder: one constant changed, same pose rendered again. The unchanged copy gave a byte-identical picture (ustrasana back, solid).

## Not confirmed

- Groups 2, 3, 10, 11, 12, 13, 14 and 15: the source file is from reading the code, no experiment.
- Group 9: the module is right by its purpose, the exact condition was not found.
- The numbers in "Test to write" are proposals and were not tried on all poses.
- The other 130 asanas were seen in the default view only.
- Whether the asanas themselves are right was not judged. Muscle patches were left out.
- No tests, lint or build were run.

## What stays, and why

Written with the repairs of January 2027. Every fault that is not named here is repaired.

| Fault | Why it stays |
|---|---|
| kukkutasana and tittibhasana, default, Solid and Outline: the seat is one straight edge (group 2) | The corners are round now. The edge itself is the body: between the two hip joints the table (`core/body.ts`) has no seat that bulges, and a curve in the picture alone would be a figure that is not the one in 3D. It belongs to the seat of E13-04. |
| setu-bandhasana, default, Solid: notch at the hip (group 2) | It is the place between the two thighs, seen from the side. Its corner is round now. |
| bakasana, front, Solid: step at the thigh (group 2) | The crumbs are gone. The step is the knee that looks out beside the upper arm, and it is there in Outline too. |
| marichyasana-b and virasana, default, Solid: a slit in the far leg (group 2) | The leg is folded, and the slit is the gap between thigh and shin. It ends at the knee, where the two are one. |
| supta-padangusthasana, back, Solid: horn beside the neck (group 2, tiny) | It is the shoulder between the head and the lifted arm, and both keep their gap from it. |
| marichyasana-c outline back (4) | The bound hand: thumb and fingers are on the far side of the wrist, and what is seen of them ends where the trunk begins. A hand is never cut by the rule for loose ends, because every finger would be a hook for it. |
| gomukhasana outline default and three-quarter (4) | The stub at the armpit is gone. The forearm goes on behind the head and comes out at the neck: two pieces of one arm. At the knee in the three-quarter view the toes of the upper foot look out behind it, as in Solid. |
| svarga-dvijasana outline default (4) | The triangle is the hole between the bound arm, the hand and the thigh: there is background in it. |
| utthita-hasta-padangusthasana outline default (4) | The line with two free ends is gone. The two that are left are folds: the armpit and the buttock. |
| urdhva-padmasana outline default (4) | Two of the five ends are gone. The others are the two sides of a shin and the elbow on it, each with one free end. |
| bakasana outline front (4) | The hooks at the shoulders are gone but for a nib. The stubs at the head are the shoulder line, which comes out from behind the head and ends at the arms. |
| astavakrasana outline side (4) | The hook is straight now. The free lines are the two sides of the bent arm and of the thigh behind it; without them the limbs would be open. |
| garbha-pindasana outline default (4) | Both arms go through between thigh and calf. The forearm and the knee end at the leg that covers them. |
| ardha-navasana outline default (4) | The hands are clasped behind the head and seen from the side: the fingers under the head are all there is of them. The far leg is repaired. |
| supta-padangusthasana outline back (4) | The free line beside the chin is gone. The stub at the waist is the flank between the trunk and the thigh, as at every groin. |
| ananda-balasana outline default (4, tiny) | The crease of the groin and the end of the thigh lie half a line beside each other. See the blots of E13-15. |
| sukhasana outline default (4, tiny) | The knee ends at the hand that lies on it. |
| uttanasana outline default (5) | The far leg is hidden behind the near one and the trunk but for the strip in the lap. That strip is right. |
| parsva-bakasana outline default (3) | The black blot is gone. What is left are two legs, a grey one before a black one, and both are seen. |
| garudasana outline front (3) | The foot that is hooked behind the calf looks out behind the shin by less than two lines. It is there in Solid too. |
| bhujapidasana outline default (3) | The blots are gone. The small white triangle beside the forearm is the hole between the forearm, the shin and the trunk. |
| baddha-utthita-parsvakonasana outline side (3) | The hand is open now. Upper arm and forearm still run close at the elbow, because the elbow is folded flat. |
| upavistha-konasana outline default (3) | The blots at the armpits are gone. The thigh ends where it comes within two lines of the arm, so the wedge of air between them has no tip. |
| padmasana outline default (3) | The wedges are gone. At the left the waist lies within two lines of the arm all the way and has no line of its own, at the right it does not. |
| anjaneyasana and utkatasana outline default (11, tiny) | The nib behind the arm is the front of the neck, seen between the arm and the head. |
| utthita-trikonasana side, Solid (1) | The hand that ends as a spike is the lower arm seen along the leg. The front foot is there now. |
| marichyasana-c back, Solid (1) | The hand is there now. The slits beside it are the gap between the fingers, the thumb and the back. |
| pindasana stick default (8, wrong) | Every bone is in three pieces at most now and no piece between two gaps is a crumb. Two folded legs, two arms and the head still lie on one spot seen from the side, and in lines of one width that stays hard to read. Another camera for the asana would help, and that is a change of the pose file. |
| marichyasana-d stick default (8, wrong) | The thigh and the shin of the folded leg, the spine and the left arm lie on each other in this view, at angles too flat for a gap. Nothing is cut into pieces. It is the camera of the asana here too. |
| baddha-utthita-parsvakonasana stick default (8) | The V is the bound arm, which goes through under the thigh: what is above the thigh and what is below it is one arm with one gap. |
| garbha-pindasana stick default (8) | Upper arm and forearm of a folded elbow lie within two lines of each other, so the space between them fills up near the elbow. |
| parsvottanasana stick default (8) | The same: the forearms are folded up behind the back, and the elbow is a sharp point. |
| bhujapidasana stick default (8, tiny) | The foot begins where the head stops hiding it, and its end is cut along the outline of the head, as every line behind another one. |
| anjaneyasana stick default (9) | The arm begins at the spine now and runs along the ring, at 0.81 of its radius. A line that flat cuts nothing, and virabhadrasana-a looks the same. |
| halasana back stick (9, wrong) | The ring is whole now. Both shins go over it, and with a gap for each only a cap and two horns were left. |
| bitilasana stick default (12) | The knob at the hip is gone. At the shoulder the small triangle is right: the shoulder blades are drawn together, the shoulder lies above the spine, and that line is longer than two widths. |
| urdhva-hastasana outline, solid, anatomy default (16) | The width of the hips is in the table of the body, not in the drawing: E13-04 and E13-19. |
| savasana stick default (16, tiny) | The length of the hand is in the table of the body too: E13-04 and E13-19. |
| halasana front, Solid: a white arc round half of the right hand (new) | The dark pieces of the head are gone. The hand lies half on the arm, which keeps clear of it, and half on the head, which is never cut in Solid. So the gap ends where the head begins. A gap in the head would be a rule for every arm beside a face, and is not part of these tickets. |
| tittibhasana-c front, Anatomy and Outline (new) | The two wavy lines are the sides of the waist. The trunk hangs in front of the thighs there, and the lines end where trunk and thigh become one at the hip and where the trunk goes behind the legs. Without them the thighs would have no inner edge. |

## Seen again on all 203 asanas

Looked at on 2 January 2027 in the drawing of release 3, before the narrower hips: Anatomy from the camera of each asana, all 203, at 460 px a figure, and the
doubtful ones enlarged in Outline beside Solid. Anatomy has the lines of Outline. Solid was looked at with round joints, from the camera of each asana and from
the back. There it has no fault of the joints. The causes are suspected and not proven, unless the table says measured.

Looked at again on the narrower hips of E13-04, which repaired a part of them. The ring of the head is repaired in the drawing.

| Asana, own camera | What was wrong in Outline and Anatomy | Now |
|---|---|---|
| ustrasana | wrong: the ring of the head ends as a hook in the neck, and the face is open there | Repaired. An arm had no line where it begins in the trunk, also where the head lies between the two, so the ring ended in the open. It was so in 18 asanas, seen from their own camera, the sides or three quarters |
| urdhva-prasarita-padasana | wrong: the line of the belly goes on across the raised thigh | Gone with the hips: the thigh is in front in Outline too |
| dwi-pada-sirsasana-b | wrong: the right upper arm between trunk and thigh has no line | Gone with the hips: the shoulder has its round and ends at the thigh, as in Solid |
| supta-gomukhasana | ugly: a nib on the crease of the right thigh | Gone with the hips |
| supta-padangusthasana | ugly: a stub under the raised thigh, and the far hand ends in a free hook | Gone with the hips: the crease meets the far arm |
| paschimottanasana-b | ugly: a filled black leaf between belly and thigh | Gone with the hips |
| baddha-konasana-b | ugly: double arcs at both sides of the head | Gone with the hips: one line on each side |
| tittibhasana-b, three-quarter | tiny: a black dash of the trunk beside the grey thigh | Gone with the hips |
| marichyasana-d | ugly: thigh and shin of the folded leg take turns as the edge, in short strokes with steps | Open, cause proven, see below |
| utpluthih | ugly: two free bars inside the lap, which looks like a bowl | Stays. They are the lower edges of the two shins. Supposed, not traced to the last line of the code: they end where shin and thigh are one skin near the knee, as at every folded knee |
| urdhva-padmasana | ugly: free ends round the right knee | Right as it is. Measured: the edge of the forearm runs 0.9 line widths beside that of the trunk, so the two are one line, and the line of the thumb ends there |
| pindasana | ugly: lines of two arms and two legs on one spot, with black fillings between them | Open. No single rule is behind it. The camera of the asana is to change, in the pose file |
| chaturanga-dandasana, salabhasana-a | tiny: a second stroke, or a step, about 5 line widths long where the arm lies along the trunk | Open, same cause as marichyasana-d |
| parsva-dhanurasana, krounchasana, karnapidasana from the top; also tittibhasana from the back, supta-padangusthasana from three quarters, dwi-pada-sirsasana-b from the front | tiny or small | Open, see "Small places, traced" below |
| bharadvajasana-ii, ardha-baddha-padmottanasana | looked like loose bits | Right as they are, see below |

Two edges that run together at a flat angle (marichyasana-d, chaturanga-dandasana, salabhasana-a). In `crowd.ts` two rules contradict each other there. Nearer than 1.7
line widths the farther edge gives way to the nearer one (`ONE_BLOT`), and nearer than 1.0 the inner one gives way to the outer one (`TOUCHING`). So the outline jumps from one
to the other, by 1.1 line widths in marichyasana-d. Tried: the inner line ends as soon as the white is narrower than 1.7, and the outer edge stays whole. It changes 27 asanas
from their own camera; those and 18 pictures from other views were looked at.

- Better: marichyasana-d, chaturanga-dandasana, salabhasana-a, vajrasana, matsyasana; malasana and kurmasana from the back; ardha-navasana from the front; eka-pada-sirsasana-b from the top.
- Worse: baddha-virabhadrasana (a second line under the front thigh), krounchasana (the raised shin no longer meets its foot); supta-vajrasana and bharadvajasana from the front (loose
  ends); utpluthih from the back (a grey line beside the black one); sukhasana and utkatasana from the top (loose ends at hands and feet).

It is not in the drawing. It is done only when nothing on the second list is worse than today.

### Small places, traced

Looked at enlarged, Outline beside Solid, on the narrower hips and with the repaired ring of the head. The lengths are in line widths, read from the lines after every step of
`contour.ts`. None has one small cause that could be repaired alone, so all that are open wait with marichyasana-d.

| Asana and view | What is seen | Cause |
|---|---|---|
| tittibhasana, back | fault: Solid has a small three-cornered hole between upper arm, waist and thigh, Outline has none | Each side of the hole goes for the sake of another. The thigh (3.7) gives way to its neighbours in `crowd.ts`, the arm (2.3) goes in `mend.ts` as a scrap, and then the waist (3.3) stands alone and goes in `withoutScraps` |
| supta-padangusthasana, three-quarter | fault: the air between the raised leg and the arm ends above the hip | `crotch.ts` rounds the corner of trunk and thigh and moves it up by 3.5. What is left of the line of the trunk (10) then gives way in `crowd.ts` |
| dwi-pada-sirsasana-b, front | fault: a black corner between shoulder and thigh, where Solid has a hole narrower than a line | The trunk (2.7) and the arm (1.3) run 0.3 to 0.5 apart. Both are at the edge of the body, so neither gives way, and the arm is no scrap, because that asks for a neighbour of 3 or more. The short grey line at the other shoulder is right: Solid has the grey arm there |
| parsva-dhanurasana | fault: a grey speck of 0.9 under the chin | The last bit of the left upper arm. Both its ends are within 0.6 of the end of the line of the trunk, so it counts as a link between two lines and not as a stub |
| krounchasana | fault: a black dash of 2.5 on the grey line of the raised leg | The front of the trunk beside a sliver of air, which Solid has too. The line of the thigh ends there and that of the trunk takes its place. The round blob at the hands is right: a thumb seen from its tip, as in Solid |
| karnapidasana, top | fault: the ring of the head ends in the open, 3.4 from the next line | Proven: the trunk is folded, and its upper end lies on other pieces of the same trunk. An edge inside another piece of its own part never gets a line |
| bharadvajasana-ii | right | The black bits beside the knee are the far forearm between leg and trunk. Solid has them at the same places |
| ardha-baddha-padmottanasana | right | The free line in the arm is its inner edge, which runs out in the shoulder as in Solid. The front edge of the folded shin has no line: it is at most 1.8 from that of the thigh, and only about 1 of its 16 has room |

Tried for dwi-pada-sirsasana-b: a scrap needs a neighbour of only twice its own length. It changes ten pictures. The corner gets a little smaller and stays black; laghu-vajrasana and
maha-mudra from the front and utkatasana from the top lose pieces of feet and hands. It is not in the drawing.

Not traced: the waved lower edge of the abdominal muscle in dwi-pada-sirsasana-b from the front, in Anatomy. It is a matter of the muscles.

Right as it is: in padmasana and agnistambhasana the curve of the waist is drawn at one arm only. Measured in padmasana: between the middle of the line of the arm and that
of the waist are at most 1.6 line widths, so the white between them would be 0.6 of a line at most, and the two would be one thick line. At the other arm there is room.

Salabhasana from the top has no line of the waist at either arm. Before the narrower hips it was at most 1.7 from the arm. Now, seen in Solid, it is about 1.9 at the narrowest
place of the waist, and less above and below. What has room is so short that it would be a loose stroke. It stays, and waits with the others for a better rule.

For the muscles, not for the lines: in bharadvajasana a round red spot stands alone beside the hip.
