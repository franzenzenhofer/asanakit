# E5 - Visualization quality

Goal: the traditional hand-drawn asana stick figure, drawn without defects, is the default everywhere; a
small set of other styles with a real body is offered beside it. Every asana reads correctly from any
camera, in every kept style, on screen and on paper, in 2D and 3D alike.

**Owner's decision, 2026-12-25:** "the asana must use the typical asana stick figure [...] traditional asana
stick figures, those are good! must look slightly hand-drawn as default and then different options in
settings!" The figure he pointed at is today's `stick` style: a fine pen line, an open oval head, single
lines for spine and limbs, the left side of the body in grey, a thin wavy ground line. This epic repairs
that figure (gaps, the line through the head, blobs at paper size) and never changes its character. Body
shapes (Part 2) belong to the optional styles only. E5-22 puts a test on this and is done first.

This is the core of the work. It comes after the safety net (E0) because every ticket here changes pictures
on purpose.

What the visual review saw (all 108 yoga poses rendered and looked at, sheets in the audit scratchpad):
- Hand-drawn styles leave white gaps at knees, elbows, wrists and ankles: each bone is its own stroke.
- There is no body. In `stick`, `blueprint` and `minimal` there is no trunk volume and no hand; a foot is a
  short tick; in side view left and right collapse into one line.
- The trunk of the heavy styles is a pillow through six landmarks. It does not follow the spine, hides the
  arms in `silhouette`, and collapses to a thick line in profile. The spine is a few straight segments, so
  cat, wheel, camel and cobra show corners.
- The head bone is painted as a limb through the head. The head ellipse does not foreshorten.
- The fade for far limbs turns load-bearing limbs pale (both legs in skandasana, the arms in
  urdhva-hastasana) and nearly vanishes on paper.
- `anatomy` is unreadable: loose muscle capsules, no outline. Muscle placement uses the camera azimuth
  (`src/anatomy/muscles.ts`), so with the figure turned 180 degrees quadriceps and abdominals sit on the
  wrong side. This is the kind of view hack the doctrine forbids.
- The `angle` annotation prints the angle on screen, not the joint angle: the number changes with the
  camera. Long labels are clipped because the bounds ignore text.
- Block, strap, wall and ground are flat picture-plane sketches, invisible in 3D; bolster, chair and blanket
  do not exist. Adding one prop touches at least 6 files and nothing fails when the 3D part is forgotten.
- 3D ignores styles: own colours, radii, head proportions, and a nose that 2D deliberately lacks.
- `--caption` cuts cue text off on both sides.
- Of the 7 styles `stick` is the usable default and `blueprint` the cleanest; `ink` and `poster` are nearly
  the same; `minimal` is too faint to print.

Rules for this epic:
- Every ticket's proof includes `npm run look` and looking at the sheets (E0-04), then `npm run
  golden:update` in the same commit with the number of changed keys in the message.
- No view-specific code. 2D is a projection of the 3D body. If a shape needs a camera test to look right,
  the shape is wrong.
- Styles stay data. A new look is a token set, never a branch.

Read `README.md` in this folder first. Paths are written as at commit eea40ef; after E2 apply the mapping.

## Part 1: correct what is wrong

### E5-22 The traditional figure is protected
- Goal: a test and a reference picture hold the character of the default figure, so no later ticket can
  turn it into something else.
- Why: the owner's decision of 2026-12-25 (see the top of this file). This epic changes how everything is
  drawn; the default figure must come out of it repaired, not redesigned.
- Files: `tests/render/default-figure.test.ts` (new, what the figure looks like), `tests/render/ink.ts` (new,
  measures a picture in its pixels), `tests/render/default-style.test.ts` (new, every entry without a style),
  `docs/design/figure-reference.png` (12 poses in `stick` at commit `eea40ef`, the look the owner approved),
  `src/format/vocabulary.ts` (`DEFAULT_STYLE_ID`, the one place that names the default).
- Steps: the test asserts for `stick`: it is the default style of the renderer, the sheet and the CLI; the
  head is an outlined ellipse without a dark fill; the figure stroke is between 1 and 3 percent of the
  figure height; the pen irregularity (`hand`) is above zero; the left side has its own grey tone; the
  ground is one pen line; the body has no volume. All of this is measured in the drawn picture, not read from
  tokens or paths, so a ticket may change how a limb is built. "No volume" is counted: a row through the chest
  crosses arm, spine, arm and nothing else, and the trunk of virabhadrasana-b is one thin line from five
  cameras. When E5-06 brings the token for the body mode, this test needs no change. Every later ticket of this epic compares its `npm run
  look` sheet of `stick` with the reference picture and says in the commit what changed and why that is a
  repair.
- Proof: the test; changing the head fill to black or the default style to another id fails it.
- Depends on: E0-07. Size: S. Do this ticket first in E5.

### E5-01 Limbs without gaps
- Goal: a limb is drawn as one continuous stroke through its joints, or its bones overlap with round caps.
- Why: the gaps are the first thing the eye sees in every hand-drawn style.
- Files: `src/render/figure.ts`, `src/render/bones.ts` (new), `src/render/hand.ts`,
  `tests/render/figure.test.ts` (new).
- Steps: each bone stays one pen mark with round ends, and the ink reaches the joint, so the marks of a chain
  (leg: thigh, shin, foot; arm: upper arm, forearm, hand; spine) overlap there; one polyline through the pen
  would round a sharp knee off. Every bone keeps its own depth.
- Proof: test: at every joint the outlines of the two bones overlap; sheets viewed.
- Depends on: E0-07. Size: M.

### E5-02 The head
- Goal: no bone line through or above the head; the head foreshortens with the camera; the gaze direction
  reads at a glance.
- Why: see above; in top view the head angle is arbitrary and the ellipse stays full size.
- Files: `src/render/head.ts`, `src/render/head-shape.ts` (new, the ellipsoid in the picture), `src/render/ellipse.ts`
  (new, taken out of `hand.ts`), `src/render/bones.ts`, `src/render/camera.ts`, their tests,
  `tests/render/head.test.ts` (new), `editor/hit-targets.ts` with its rules in `components.css`.
- Steps: the head bone is never stroked; project the head as a 3D ellipsoid (width and height from the style, depth
  from `src/core/body.ts`); the neck ends at the outline of the head from every camera; the shade on the back of the
  head, derived from the head frame, is the one mark that says where the face is: no second mark; the group of the
  head carries `data-bone="head"`, and the Studio makes its oval the thing to tap.
- Proof: test: no path with `data-bone="head"`; the head of a figure looking at the camera is the oval
  of `HEAD_RADII` (0.046 by 0.062, the one the owner approved), and seen from straight above it is as deep as
  `front` and as wide as `side`; the neck of every bundled pose meets the outline from 7 cameras; sheets viewed.
- Depends on: E4-08. Size: M.

### E5-03 Captions fit
- Goal: titles, cues and descriptions wrap inside the picture.
- Why: cue text is one unwrapped line per cue and runs out on both sides at the default size.
- Files: `src/render/text.ts` (new: measure by a per-font width table, wrap, shrink to a minimum size),
  `src/render/words.ts` (new: where names and cues stand), `src/render/font-widths.ts` (new, written by
  `npm run font:widths`), `src/render/scene.ts`, `tests/render/text.test.ts` (new). Descriptions are drawn on sheets
  only and wrap in E7-02; labels of annotations are E5-05.
- Proof: test over all bundled poses: no text line is wider than 0.9 of the picture width.
- Found in the review: a word without an end stalled the wrapper, 2,000 letters for seconds. Every letter is now measured once and
  added up (`line-break.ts`, `text-width.ts`); no line of any picture breaks elsewhere. And the test that a wide pose stays inside its
  picture read an attribute no figure has, so it measured nothing. It reads the paths now.
- Depends on: E0-07. Size: S. E7-02 uses the same helper for sheets.

### E5-04 Muscles are placed in 3D
- Goal: each muscle has an offset in the local frame of its bone and is projected like everything else.
- Why: the azimuth trick is wrong for a turned figure, any twisted trunk and any custom camera.
- Files: `src/anatomy/muscles.ts` (data: local offsets; `muscleInstances(muscle, azimuth)` is deleted),
  `src/anatomy/bellies.ts` (new: the muscles on a solved figure, in space) with its test,
  `src/render/anatomy.ts`, `src/render/bones.ts` (a mark says which bones it stands for), `src/render/figure.ts`
  (bellies join the depth sort), `tests/render/anatomy.test.ts` (new).
- Proof: test: for root yaw 0, 90, 180, 270 and cameras front and side the quadriceps belly is on the front
  of the thigh in world space; far-side bellies are behind the bone in the draw order; left and right are mirror images.
- The bellies read the roll of `spine`, `thorax`, `upperArm`, `forearm`, `thigh` and `shin`. Where the roll of an
  aimed bone is arbitrary, its muscles are on the wrong side: see E3-08.
- Corrected after an anatomy review: nine muscles ended in the wrong place, because each was one belly on one bone. The
  abdominals and the spinal erectors stopped at the waist, the lats at the ribs, the trapezius was a knot at the
  shoulders, the hip flexors lay on the thigh, the rotator cuff inside the deltoid. Now a muscle is a list of `pieces`,
  each on its own bone, that meet halfway at a joint, so none swings off the body in a deep bend. Deltoid and serratus
  moved, the glutes run from beside the sacrum outward to the thigh. The sources are named in `muscles.ts`.
- `bone` of a muscle is the one bone that stands for it in the 3D figure, which colours whole bones. No such bone
  changed: a piece on the pelvis or the collarbone does not colour the trunk.
- Depends on: E0-07. Size: M.

### E5-05 Annotations tell the truth and stay inside
- Goal: the `angle` annotation shows the 3D joint angle; bounds include text, arcs and arrow curves; no two pictures on
  one page share an id.
- Why: a number that changes with the camera is wrong teaching material; two SVGs on one page share the
  marker id `asanakit-arrow` and the first definition wins.
- Files: `packages/engine/src/render/`: `annotations.ts`, `annotation-marks.ts` and `annotation-text.ts` (new),
  `annotations-inside.test.ts` (new), `scene.ts`; `core/vec2.ts` and `core/vec3.ts` (`interiorAngle3` replaces the flat one).
- Corrected: the ticket wanted a marker with an id unique per document. The head of an arrow is now a path of its own:
  no marker, no id, nothing to share. It also takes the `color` of its arrow, which the one marker could not.
- Decided: the arc is flat in the picture, from drawn limb to drawn limb. A limb drawn shorter than a fifth of its length
  points at the camera and has no direction there, so an arc would begin at nothing: only the number is drawn.
- Decided: a long label is broken into lines of ten font sizes. On one line it would shrink every figure of its sheet.
- Decided: text stands outward from the middle of the figure, or above a line that lies, so a mirrored pose is lettered as
  the mirror image. A mark exactly in the middle has its text on the right in both. Texts do not avoid each other.
- Proof: test: the printed angle is equal from 5 cameras; a 70 character label stays inside the view box and inside its
  cell; a page of several pictures with arrows has no id at all; without an arrow there is no arrowhead.
- Found in the review: an `angle` between a landmark and itself still printed its `label`, and a `plumb` line ended with the figure and
  not with the picture. It now has the whole height between the names and the cues; on a sheet, the height its row has for figures.
- Depends on: E3-09, E5-03. Size: M.

## Part 2: a body, for the optional styles

The default `stick` figure and `blueprint` stay line figures. The tickets of this part add shapes that only
the styles `outline`, `solid` and `anatomy` draw.

### E5-06 Limbs with shape
- Goal: each limb segment is a tapered capsule with radii from the body table, drawn as an outline or fill
  according to the style.
- Why: constant-width lines cannot show which way a limb turns or how thick a thigh is against a forearm.
- Files: `src/render/body/limbs.ts` and `src/render/body/taper.ts` (new, with their tests), `src/core/body.ts`
  (`LIMB_RADII`, one radius for each joint), `src/render/bones.ts`, `src/render/styles.ts` (token `figure.body`:
  `line | outline | solid`), `tests/render/body.test.ts` (new).
- Steps: project the 3D capsule (two spheres and the tangent hull) so foreshortening is automatic; `stick`
  keeps the line mode and stays unchanged.
- Decided: `solid` has the mode `solid`, `outline` and `anatomy` the mode `outline` (E5-15). The others keep the mode `line`.
- Decided: the 3D scene and physics keep the thin sticks of `BONE_RADII` until E5-14, which removed that table.
- Still so after E5-09: a segment has one depth, so where a third limb lies between two segments of a limb
  (the lower hand of utthita-trikonasana), the nearer segment cuts into its outline.
- Proof: test: a thigh pointing at the camera projects to a circle; sheets viewed in the outline styles.
- Depends on: E5-01, E4-08. Size: M.

### E5-07 A trunk that follows the spine
- Goal: the trunk is built from cross sections along a smooth curve through pelvis, lumbar, thorax and neck,
  correct in every view.
- Why: twists and backbends are defined by the trunk; today it is a pillow or a line.
- Files: `src/render/body/trunk.ts`, `src/render/body/spine-curve.ts` and `src/render/body/hull.ts` (new, the outline round
  ellipsoids), `src/render/body/limbs.ts` and `src/render/body/taper.ts` (a limb is open at the trunk), `src/render/in-picture.ts`
  (new), `src/core/body.ts` (`TRUNK_SECTIONS`), `src/render/bones.ts`, `src/render/figure.ts`, `src/render/styles.ts`,
  `tests/render/trunk.test.ts` (new). `src/render/spline.ts`, the pillow, is deleted.
- Steps: a spline through the spine joints for drawing only (the solver stays as it is); elliptical cross
  sections for pelvis, waist and rib cage, oriented by the bone frames so a twist shows; the outline is the
  projected hull.
- Decided: the trunk belongs to the styles with `figure.body` `outline` or `solid`. The tokens `torsoWidth` and `fill` are gone.
- Decided: the shoulders and hip joints belong to the trunk, and the trunk is in the middle: it has the tone of the right
  side, like the spine. The grey of the left side begins at the shoulder and at the hip joint.
- Decided: the lowest cross section lies on the line between the two hip joints, not in the frame of `pelvis`. In utthita-trikonasana
  that bone leans with the spine while the hips stay level, and the section would look out below them.
- Decided: beside a trunk with a shape the head lies over the neck, unless it is behind the trunk by more than half its own
  depth. The trunk has one depth, after E5-09 too, so a limb is wholly in front of it or wholly behind it.
- Proof: test: in profile the trunk depth is the sagittal radius, not zero; marjaryasana and
  urdhva-dhanurasana show no corner (maximum direction change between samples under a set limit); sheets
  viewed.
- Depends on: E5-06. Size: L. Split if needed: (a) spine curve, (b) cross sections and hull.

### E5-08 Hands and feet
- Goal: a hand is a palm with a thumb side, a foot is a sole with heel and toes, each oriented by its bone
  frame.
- Why: grips, palms on the floor, tucked toes and feet in front view cannot be shown with a line. In front
  view standing feet shrink to dots.
- Files: `src/render/body/hands-feet.ts` (new, with its test), `src/render/body/ellipsoid.ts` (new, taken out of `trunk.ts`),
  `src/render/body/hull.ts`, `src/render/body/limbs.ts` (a limb is open where a hand or a foot closes it), `src/core/body.ts`
  (`HAND_AND_FOOT_PIECES`, `OUTER_TOES`), `src/render/bones.ts` (the stroke of a foot), `tests/render/body.test.ts`.
- Steps: a palm with a thumb and a sole with heel and toes, each a few flat ellipsoids in the frame of its bone and the
  hull round them, projected; the hand twist channel turns the palm. In the line styles (`stick`, `blueprint`) the foot
  stays a short stroke and there is no hand.
- Decided: the stroke of a foot goes from the ankle to the outer toes, not along the middle of the sole. A line from heel to
  toe has no length from the front, and neither has the bone. The way to the outer toes is a line in space too, so every
  camera is treated alike, and from the front it is what a teacher draws: down and a little outward. `toeL` and `toeR` stay
  where they were, so nothing but the picture changes.
- Decided: the thumb and the little finger of the keypoint export are the ones that are drawn. The old points lay past the
  end of the hand.
- Decided: the hand is as long as its bone and a finger's thickness, smaller than a real one. The rig has no fingers, and
  `handTip` is what touches the floor.
- Done in E5-14: the hands and feet of the 3D figure.
- Left to E6: the roll of hands and feet shows here for the first time. The poses that have it wrong are listed in
  `E6-pose-library-quality.md`.
- Proof: test: in tadasana from the front both feet have a visible width; in adho-mukha-svanasana the palms
  lie in the floor plane; the thumb is on the outer side from the front and the back; mirrored poses have mirrored hands
  and feet; sheets viewed.
- Depends on: E5-06, E5-07. Size: M.

## Part 3: depth

### E5-09 Occlusion instead of fading
- Goal: where one body part passes in front of another, the back one is interrupted by a small gap; nothing
  is made pale for being far. The grey left side of the default figure stays: it is a tone of the body
  side (E5-10), not a fade.
- Why: the fade misfires on symmetric poses and vanishes in print; crossing limbs of the same colour merge.
- Files: `src/render/paint-order.ts` (new, the one order), `src/render/hiding.ts` (new, what a prop hides),
  `src/render/joints.ts` (new, the dots), `src/render/gaps.ts` and `src/render/lifted-mark.ts` (new, gaps in lines),
  `src/render/body/interrupted.ts`, `src/render/body/remainder.ts` and `src/render/body/region.ts` (new, gaps in
  filled shapes), `src/render/figure.ts`, `src/render/bones.ts`, `src/render/props.ts`, `src/render/styles.ts` (the
  token `occlusionGap`; the one for the fade is gone), `tests/render/depth.test.ts`, `tests/render/gaps.test.ts` and
  `tests/render/remainders.test.ts` (new).
- Steps: sort all drawables together: body parts, joints, muscle bellies and props (a block or a blanket in front of the
  body must draw in front); interrupt the part behind at a crossing.
- Decided: the line behind is cut, and nothing is laid over it. A halo in the colour of the paper shows as a stripe on every
  other ground, eats into the ground line and the mat, and is a guess in a picture without a background. A pen mark is made
  whole and cut afterwards, so its pieces keep the swing of the line. The new ends are cut along the line in front (E9-46).
- Decided: the gap is measured along the limb in the picture, for any camera, and there is no list of poses. A line stays
  whole where a gap would tear it apart: at a crossing under about 40 degrees, beside a bend or a tip, where the two touch in
  space, and where the one in front ends or turns back at the other. Over a nearly straight joint a gap may run on.
- Decided: the pen of the style decides where there is a gap. A very small figure is drawn with a thicker pen, and it has
  its gaps at the same crossings: the pen takes more away beside them, at most a third of a piece at each end.
- Decided: a prop has no single depth, because a mat is as deep as the room. It goes down after everything that lies beyond one
  of its faces that is turned away from the camera. In a pen style a block and a bolster are paper inside, not wire.
- Decided: a filled body (`solid`) gets real gaps too. The parts in front are taken out of the shape behind, except
  round the joint in which the two meet. The head is never cut. An outlined body gets none: its lines part it already, and
  a gap beside two lines that run along each other broke one of them into dashes.
- Decided: what is left of a part of a filled body is drawn only where it is wide enough to be read as a piece of a body: one
  and a half gaps (`NARROWEST`). A rim along the part in front, a splinter or a dot is not drawn, and a part of which nothing
  else would be left is not visible. In the ball of a joint the gap opens slowly, so it makes no step.
- Decided: where a trunk looks out behind its own arm by less than that, it goes on along the arm without a gap (`rims.ts`). A
  forearm or a shin that only runs along the edge of a limb in front is left out (`spikes.ts`). Both ended in spikes.
- Decided: in `anatomy` a muscle belongs to the part of the body it lies on and goes down with it. A little ground is left
  between two muscles (E5-15).
- Decided: which of two parts is in front is asked for each pair where they overlap, in `solid` as in `outline` (`body/pile.ts`, `precedence.ts`, E9-46).
- Decided: a hand or a foot needs less room than a limb to be drawn, and where the full gap leaves too little of it the gap is half as wide (`body/tips.ts`, E9-46).
- Proof: tests: trunk and head order from 4 cameras; a limb crossing the trunk is in front on the near side and behind
  on the far side; skandasana legs are full strength; a gap at a crossing and none at a joint; a millionth of the body
  height opens and closes no gap in any bundled pose, as lines and filled; in a filled body nothing too narrow is
  drawn and nothing wide enough is missing, in every bundled pose from the cameras of the goldens; mirrored poses have
  mirrored gaps; sheets viewed.
- Depends on: E5-07, E5-10, E5-11. Size: L.

### E5-10 Left and right are told apart
- Goal: every style separates the two sides of the body by tone, so the second leg in a side view is
  visible. In `stick` this exists and stays as it is: the left side is grey (token `strokeLeft`), the look
  the owner approved.
- Why: in profile both legs lie on one line. Nothing is made pale for being far (E5-09), so the side tone must carry the
  distinction alone.
- Files: `src/render/styles.ts`, `src/render/styles.test.ts` (new, both tones can be printed),
  `tests/render/body-sides.test.ts` (new, the tone goes by body side).
- Steps: the tone goes by body side (left or right), never by distance; every style has a second tone dark
  enough to print: each tone at least 3:1 against the paper of its style, the two at least 2:1 against each
  other; `stick` keeps its two values unchanged.
- Proof: test: in a side view of virabhadrasana-a the two thighs have different stroke values and each limb
  has one stroke value from root to tip, in every style, from both profiles, front and back, mirrored too;
  sheets viewed next to the reference of E5-22. No limb is drawn see-through, so its tone on paper is its stroke value
  everywhere.
- Depends on: E5-22. Size: S.

## Part 4: props

### E5-11 A prop is one module
- Goal: each prop type is one file that returns world-space primitives; one generic projector draws them in
  SVG and one generic builder makes the meshes. Converted here: mat and block.
- Why: geometry is written twice (bounds and draw) and a third time for 3D; nothing fails when 3D is
  forgotten.
- Files: `src/props/registry.ts` (new), `src/props/mat.ts` (new), `src/props/block.ts` (new),
  `src/props/primitives.ts` (new: polygon, box, polyline), `src/render/props.ts`, `src/three/props.ts`,
  `src/props/geometry.ts`, `tests/props/registry.test.ts` (new).
- Strap, wall and ground stay lines in the picture plane until E5-12. They are named in one place,
  `props/flat.ts`; any other type of the schema without a module does not compile.
- Proof: test loops over the schema's prop union: every type is drawn and counts for the 2D bounds, and every type
  but those three has a module and at least one mesh; the mat renders byte-identically in every picture, and its
  3D model has the same triangles in the same places; a block appears in the GLB.
- Depends on: E0-07. Size: M.

### E5-12 Strap, wall and floor are real objects
- Goal: strap, wall and ground exist in world space and project correctly from every camera, in 2D and in 3D.
- Why: `wall.x` is a screen position for every camera and `wall.facing` is never read; the ground stays a
  horizontal line in top view.
- Files, all under `packages/`: `engine/src/props/strap.ts`, `wall.ts`, `ground.ts` and `around.ts` (new: how much of a floor or
  wall is shown), `engine/src/props/primitives.ts` (the new shape `surface`), `engine/src/props/block.ts`,
  `engine/src/props/registry.ts`, `engine/src/render/props.ts`, `engine/src/render/hiding.ts`, `engine/src/format/schema.ts`,
  `engine/src/format/mirror.ts`, `three/src/props.ts`, `library/poses/yoga/inversions/viparita-karani.pose.yaml` (the one bundled
  pose with a wall), and the props panel in `apps/studio/app/editor/props-panel.tsx`.
- Steps: `props/flat.ts`, `render/flat-props.ts`, `isFlat`, `FlatProp` and `SolidProp` are gone; the wall loses `x` and `facing`
  and gets `at` (`x` and `z` of a point on the floor it goes through) and `yaw` (where its face looks), like the mat; its two
  rules for mirroring are those of the mat.
- Decided: floor and wall are one new kind of shape, a `surface`. It has a face and no back and never covers the figure, because
  an asana has to be readable from every camera. A picture shows its outline, unfilled in every style; in 3D it is a light sheet
  that is seen from its face alone. Seen along its plane an outline is one line, and the pen draws that line once.
- Decided: the ground is round. A line in the room would be a dot from one side, and a rectangle would be wider from its corner.
  A circle is the same thin, slightly wavy line from every camera at eye level, an ellipse at a slant and a circle from above.
  Its `width` is its diameter, and it always reaches a tenth of a stature beyond the figure.
- Decided: a wall has no measures in the file. The piece that is shown goes from the floor to a tenth of a stature above the
  figure and as far beyond it on both sides. From exactly the side it is one line. The camera presets `side`, `left` and `right`
  stand 6 degrees off, so that both legs are seen, and show the wall as a narrow strip.
- Decided: a block bears its landmark on its upper face, whichever landmark it is, and never sinks into the floor. Its middle was at the
  landmark before, so half of it was under the floor. Under a hand that is lower than the block is high it stands on the floor
  with the hand inside: the pose has to raise the hand, because a prop never moves the figure.
- The mat was a closed outline already when this ticket began; a test holds it now.
- Contact with a prop is no part of `expect` (E3-10), so `tests/library/wall.test.ts` measures how far the legs of viparita-karani
  are from the wall. They run along it at 0.112 of a stature, about 19 cm, and cannot come nearer: the hands lie beside the hips
  and reach 0.095 past them. The mat reaches through the wall. Left to E6-09, which repairs the pose: move the arms, then the
  wall to the hips, let the mat end at the wall, and lower the limit in that test.
- Proof: tests: the wall is one vertical line in side view and the edge of a plane in top view; the distance of the legs of
  viparita-karani to its wall; the ground is wider than the figure from every side; the mat is a closed outline; every prop is
  mirrored in the room; the 3D model has each prop where the picture has it; sheets viewed.
- Found in the review: one face is not enough, because a wall may stand before the figure as well as behind it. The 3D sheet now has its
  face on the side where the figure is, so one looks through it from the other side. A figure on both sides of the plane would be covered
  from each of them in part: then only the edges are shown, as on paper. The same holds for the ground.
- Depends on: E5-11, E3-10. Size: M.

### E5-13 Bolster, chair, blanket
- Goal: three new prop types, each one file plus its schema entry.
- Why: restorative and beginner classes are taught with them; the data has no modification with a prop
  today.
- Files: `src/props/bolster.ts` (new), `src/props/chair.ts` (new), `src/props/blanket.ts` (new),
  `src/props/standing.ts` (new: where a piece of furniture stands), `src/props/primitives.ts` (the cylinder),
  `src/render/silhouette.ts` (new: its outline), `src/render/props.ts`, `src/three/props.ts`, `src/model/schema.ts`,
  `docs/spec/format-v3.md`, `docs/AUTHORING.md`, the props panel of the Studio.
- Mirroring these props is part of E4-07, like that of every other prop.
- Proof: registry test covers them; one example pose per prop is rendered and viewed in 2D and 3D.
- Found in the review: a chair narrower than its two tubes had a seat of negative width, and one with a very low back a tube without a
  length. The tubes of such a chair get thinner. The registry test tries the least measure of every prop.
- Depends on: E5-11. Size: M. One commit for all three: they share the new cylinder, `standing.ts` and one part of the
  spec, so none of them stands alone.

## Part 5: 3D, styles, teaching marks

### E5-14 3D uses the same body and the same style
- Goal: the 3D scene takes a `Style` and the body table; no own colours or radii; no nose.
- Why: the same pose looked different in 2D and 3D.
- Files: `packages/engine/src/core/ellipsoid.ts` and `core/body-pieces.ts` (new, with tests: the body as convex pieces),
  `core/spine-curve.ts` (moved from `render/body`), `core/body.ts`, `core/capsules.ts` (removed),
  `packages/engine/src/render/figure-solids.ts` (new, with test: the figure of a style in space, and `setOnFloor`),
  `render/scene.ts`, `render/landmarks.ts`, `render/head-shape.ts`, `render/body/`, there `muscle-sheets.ts` (new, with test: the
  muscles in space), `packages/three/src/scene.ts`, `solid-mesh.ts`, `rim.ts` and `sheet-geometry.ts` (new), `props.ts`, `html.ts`, `viewer/stage.ts`, `viewer-src/main.ts`, `packages/physics/src/settle.ts`, `surface-points.ts` (new),
  `packages/cli/src` (`--style` for the 3D outputs), `tests/library/on-the-mat.test.ts` (new).
- Decided: one table. `LIMB_RADII` stays, `BONE_RADII` is gone. Pictures, meshes and physics are made of the same pieces, each the
  hull of a few ellipsoids (`bodyPieces`). Physics needs one point more: the back of the heel, without which the weight of a standing
  figure lies just behind its round heel and it falls over.
- Decided: the 3D figure follows `figure.body` like the picture. A line style, so the default, is built from round sticks as thick
  as the ink and the white oval head with its line and its shade. The body shapes belong to the optional styles only, in 3D too.
  There are no balls on the joints, unless the style has dots there.
- Decided: ink and paper have their exact colour in 3D under any lamp. The light only shades a filled body, and the props.
- Decided: `anatomy` shows its muscles in 3D, because its style says so. They are the strips of the picture (E5-15) as sheets on the
  skin: a full patch works, a striped one is stretched. No bone is coloured, so `MuscleDef.bone` and `bonesShowing` are gone. All
  sheets of a pose lie inside the line round the body, however many muscles it works. A finger in the viewer goes through them.
- Decided: the line round a body is as wide in 3D as on paper, half of it inside the edge. Where two parts of a body meet, what lies
  inside the other part is left out, because it was seen as flecks on the paper (a slash over the belly of savasana).
- Decided: the body lies on the ground, but **not by the solver**, against the first text of this ticket. The solver keeps the lowest
  joint at height 0. `setOnFloor` of the engine raises the solved figure by as much as it reaches below its lowest joint, for the 3D
  scene and for the pictures of the styles with a body, so no lift is known to 3D alone. Reasons:
  - Measured over the 108 poses, a filled body reaches up to 0.053 below the floor (savasana, apanasana, viparita-karani), 0.042 in
    dandasana and padmasana, and nothing in tadasana. It depends on the style how much it is, and a skeleton has no style.
  - The picture of the line figure is not raised: a leg on the floor lies on the line of the floor. Raised by the body, the lines of
    savasana hover visibly over the mat. Instead the lines of all that `contact` or `expect` puts on the floor go down to meet its line,
    its head lies there with its outline, and a head in the air keeps paper under it (`setInPicture`, `render/lines-on-floor.ts`, E9-46).
  - Contacts, claims, dragging, keypoints and the golden skeletons speak of joints. They stay exactly as they were.
  - A figure that floats is not lowered, and one that was posed under the floor is still seen there.
  - A stiff body raised by its thickest part left feet, hands and heads in the air, by up to 0.021 (E9-46). So `setOnFloor` then
    lays every part on the floor that is as near to it as `contact` allows, and the bones between give way a little
    (`render/press.ts`). No contact of the library is more than 0.005 off (`tests/library/on-the-floor.test.ts`).
  - `setOnFloor` knows the floor and no prop. viparita-karani is the one pose of the library that rests on one: its shoulders are on
    the floor and raise it by 0.053, which brings the pelvis to 0.005 or 0.006 above its blanket (`tests/library/wall.test.ts`). A
    figure that rests on a prop alone, such as the seat of a chair, would not be raised and would sink into it by its own thickness.
- Decided: `unproject` answers in the space of the solver, also for a raised figure (`carryAlong`). A `Pull` of the 3D viewer is in the room, where
  the figure is seen: only the way from its pivot to its target is that of the pose.
- Left to E6: with a real body `--settle` shows what the thick sticks hid. uttanasana, padahastasana, padangusthasana and
  parivrtta-utkatasana now fall over, because their hands reach lower than their soles (uttanasana by 0.03) or their weight is behind
  the feet; ardha-uttanasana, hanumanasana, marichyasana-d and sukhasana now stay. Over the library 45 figures tip by more than 20
  degrees, before it were 43. The poses are to be repaired, not the physics.
- Proof: material colours equal the style tokens and mesh radii the body table, and no line crosses the belly of a lying figure
  (`packages/three/src/scene.test.ts`); no figure of the
  library sinks through its mat, read from the exported files (`tests/library/on-the-mat.test.ts`); eight figures looked at beside
  their pictures; scene goldens updated on purpose, golden skeletons unchanged.
- Found in the review: the viewer raised a figure posed under the floor twice, so a finger took hold of it beside the place where it was
  seen (`buildPlacedFigure`). And the camera of the viewer knew one size of figure: distances and planes are now in statures.
- Depends on: E5-08. Size: M.

### E5-15 The style set
- Goal: every shipped style is distinct, readable at sheet size and printable; the rest is removed.
- Why: 7 styles to maintain for decades, of which 2 are usable today.
- Files: in `packages/engine/src`: `format/vocabulary.ts` (`STYLE_NAMES`, the one list), `render/styles.ts`,
  `render/body/muscle-strips.ts` (new, the muscles on the skin) and `render/body/muscle-regions.ts` (new, what the camera sees of
  them), `render/body/limbs.ts`, `trunk.ts`, `taper.ts`, `hull.ts` and `hands-feet.ts`, `anatomy/muscles.ts`, `anatomy/muscle-bones.ts`
  (the rest of `bellies.ts`); `render/anatomy.ts` is deleted. `scripts/style-sheets.ts` (new, the five sheets,
  drawn by `npm run look`), `tests/render/style-print.test.ts` (new), `README.md`, `examples/`.
- Steps: target set, with the names the Studio shows in its settings: `stick` ("Hand-drawn", the
  traditional figure, the default for screen, sheet and print), `blueprint` ("Ruled", exact straight
  lines), `outline` ("Outline", a body outline), `solid` ("Solid", a silhouette with arms visible in front
  of the trunk through the gap), `anatomy` ("Anatomy", muscles as shaded regions on the body outline). The
  ids and display names live in one exported list, the single source for the CLI help, the docs and the
  Studio. `ink`, `poster` and `minimal` are removed. No legacy: a removed id is an unknown style and fails;
  bundled sheets and examples that name one are changed in the same commit. Remove the dead tokens `props.accent`, `muscles.outline`, `muscles.outlineWidth`.
- Decided: a muscle is a strip on the skin, and only the side of the body that faces the camera shows any. One that works is a
  full patch, one that is stretched has stripes across it, one that does neither is not drawn. The tones were greys at first and are red and
  blue since E9-46; the stripes say the same without a colour. A muscle of which less than a tenth is in sight is left out: it would be a splinter at the edge.
- Decided: `blueprint` has white paper. Its tint would have printed over the whole page, and its left tone had almost no
  reserve (3.02 to 1). `solid` takes the left grey of `stick`.
- Decided: the shin of an outline is opened until past the heel, so the heel of phalakasana from the back is one line with it.
- Still so: a shin or thigh that points at the camera shows its thick end as a ring (chaturanga-dandasana from the back). That is
  the true outline of the body there.
- Done in E5-14: the 3D figure has the same strips, and no longer whole bones in red and blue.
- Left to E6: where a pose has its pelvis turned back to front, the muscles of the pelvis show on the wrong side.
- Proof: one sheet per style with 12 poses at 45 mm cells, viewed; a test asserts a minimum stroke width and
  contrast for each style at that size.
- Found in the review: `buildViewerHtml` took an unknown style from JavaScript and showed the default one. Every way into a style is an
  error now (`resolveStyle`, `checkStyle` in `html.ts`).
- Depends on: E5-09, E5-04. Size: M.

### E5-16 Gaze and breath as marks
- Goal: a render option draws the drishti as a short gaze line from the head and the breath as a glyph, both
  from the pose data.
- Why: `drishti` and `breath` are in every pose and never drawn outside a sheet caption.
- Files: `src/render/teaching.ts` (new, draws both marks), `src/render/gaze.ts` (new, each drishti maps to a target: a
  landmark, or a direction in the frame of the head or of the room; not in the vocabulary, because a target needs the
  solved figure), `src/render/scene.ts`, `src/core/head.ts` (the point between the eyes),
  `packages/cli/src/drawing-options.ts` (`--gaze`, `--breath`), `scripts/golden.ts`.
- Steps: off unless asked for, in the engine and in the CLI. Of two hands or feet the higher one is meant, of two at one
  height the one the face is turned to, else the middle between them. Nose, brows and side are ways to turn the eyes: as
  far up or sideways as they turn down to the tip of the nose. `parsva` goes to the side the head is turned to; a face
  straight ahead names no side and gets no line. A line that points at the camera is a dot. The breath has the signs of
  the printed sheet, `free` too. No field, no mark.
- Proof: test: the gaze line of utthita-trikonasana points at the raised hand; sheets viewed.
- Depends on: E3-05, E5-02. Size: M.

### E5-17 In-between frames
- Goal: `interpolatePose(a, b, t)` returns a valid pose between two poses.
- Why: transitions and vinyasa are what a sequence is made of; a strip of in-betweens shows how to get from
  one asana to the next.
- Files: in `packages/engine/src`: `edit/interpolate.ts` (the pose), `edit/between.ts` (the figure) and `anatomy/joint-way.ts` (one
  joint), new, with their tests, `edit/solved.ts`, `core/quat.ts`; `tests/edit/interpolate.test.ts` (new); in `packages/cli/src`:
  `commands/render.ts`, `draw.ts`, `output-plan.ts`, `option-values.ts`.
- Steps: spherical interpolation of bone orientations, linear for root position; a CLI command `strip` that
  renders n frames in a row.
- Which frame a bone turns in was measured on 503 pairs of bundled poses, every 23rd of all ordered pairs, at 25, 50 and 75 percent:
  1,509 figures, each choice written the same way and checked by `validatePose`. Degrees are those beyond a joint range, added up.

  | A bone turns | degrees beyond | impossible movements (`joint-cannot`) |
  |---|---|---|
  | in the world | 273,150 | 3,032 |
  | against the pelvis | 244,890 | 3,050 |
  | against its parent | 99,853 | 1,377 |
  | against its parent, the longer way round where the shorter leaves the range | 79,647 | 1,377 |
  | the same, and a knee or elbow bends and rolls each about its own axis (chosen) | 64,882 | 81 |

  All five begin at the rolls `limb-fit.ts` finds. With the rolls as the formula draws them the parent frame has 134,051 degrees. Between
  the 55 poses whose own joints are all in range, 134 of 2,970 ways have a finding halfway, and 1,240 with the drawn rolls.
  Angles interpolated channel by channel gave 61,282 degrees but more findings at the neck (49 instead of 8).
- As built: 2,120 findings in the 1,509 figures (1.4 each) and 1,482 in the 1,006 ends (1.5 each), so the way adds none on average.
- The whole body turns by where the line through its hips points, how far that line leans and the somersault about it, each the shorter
  way (`edit/whole-turn.ts`), and the turn of the pelvis goes into the root. Where that line is nearer to upright than to level at one
  end, the body turns the shortest way instead. One turn about one axis would carry a
  standing figure sideways into Headstand, which the library writes facing the other way.
- What a pose on the way says is decided in the comment of `interpolatePose`. Different `scale` is an error.
- Known limits: the floor is the one contact. Hands or feet that both poses have on the floor can lift a little (1,163 of 2,340 shared
  contacts still hold; `contact` lists only those), sitting hips rise while a leg folds under them, and limbs can pass through each other.
- Five bundled poses hold a twist of 180 degrees: sirsasana, adho-mukha-vrksasana and pincha-mayurasana between chest and neck, halasana
  and salamba-sarvangasana in the lower back. A way to them turns the neck or the trunk around.
  The four prasarita-padottanasana have hip bones turned by 180 degrees against the pelvis, so a way to them turns the whole figure
  around and lays it flat halfway. The poses are what has to change, in E6.
- Proof: test: t = 0 and t = 1 reproduce the two poses; bone lengths are constant at every t; a strip from
  uttanasana to ardha-uttanasana is viewed.
- Depends on: E5-08. Size: M.

## Part 6: posing by hand

The Studio lets a teacher change a posture without knowing joint angles: pull a hand and the elbow follows
(`docs/concept/studio.md`, section 6.3). The maths for that is engine work and belongs to the figure, not to
the app.

### E5-18 From picture to space and back
- Goal: `projectLandmarks(pose, options)` gives the picture position and the depth of every landmark, and
  `unproject({ x, y, depth }, pose, options)` gives the point in space. `options` are those of `renderSvg`: camera and
  size alone do not say where a figure stands, because a picture is fitted to the pose, its props, title and style.
- Why: the app places drag dots on the 2D figure and must read a finger position. The projection exists
  only inside the renderer.
- Files: `src/render/project.ts`, `src/render/camera.ts`, `src/render/scene.ts` (`sceneOf`, shared with the renderer),
  `src/render/landmarks.ts` (new), `tests/render/landmarks.test.ts` (new).
- Proof: test: project then unproject returns the landmark within 1e-6 for 5 cameras; the projected points
  lie on the rendered figure (compare with the bone paths of the SVG).
- Depends on: E0-07. Size: S.

### E5-19 Pull a hand, the elbow follows
- Goal: `dragLandmark(pose, landmark, target, { planted, bothSides, maxTurn })` returns a new valid pose.
- Why: this is the heart of the asana editor. Today only "aim one bone" exists, inside the app.
- Files: `packages/engine/src/edit/`: `drag.ts` (the function), `drag-limb.ts`, `drag-hips.ts`, `drag-head.ts` (what is pulled), `tip.ts`,
  `limb.ts`, `read-limb.ts`, `limb-check.ts`, `posture.ts` (the body), `two-bone-ik.ts`, `farthest.ts`, `whole-degrees.ts` (the
  mathematics). Tests beside them, and `tests/edit/drag.test.ts` for what needs the bundled poses.
- Steps: two-bone inverse kinematics for hand and foot (analytic, no solver library: the closed-form
  solution for two segments is a few lines and never changes); elbow and knee aiming; hips move over planted
  feet; head aiming. Joint ranges limit the result. Angles are written in whole degrees. A small move never
  causes a jump. Planted landmarks (the pose's floor contacts) stay within 1 percent of the figure height.
- Decided, how a pull ends:
  - The target is a point of the room the solved figure stands in. Nothing is pulled below the floor, and what alone carries a
    grounded figure stays on it.
  - Out of reach: the limb is straight and points at the target. It never bends the wrong way.
  - On the shoulder or hip itself, or nearer than the limb can fold: it folds as far as it goes and keeps its direction, which
    such a target does not give. Near it the hand goes round by at most 10 degrees per call.
  - Where a joint range or the floor blocks the way, the limb goes as far as it can and then slides along the axes of the room.
  - The elbow takes the shortest turn of the whole arm, which leaves it nearest to where it was. It gives way sideways only
    where the hand could not go on otherwise.
- Decided, `maxTurn`: no bone turns by more than 15 degrees per call unless the caller says so. A finger that is far ahead is
  followed over several calls, and a pull that gains less than 0.05 percent of the height returns the same pose, so nothing
  creeps under a resting finger. `maxTurn: 180` gets there in one call.
- Decided, whole degrees: the bones of a limb are rounded together, to the combination that leaves the hand nearest to its
  place, and one that would push a joint beyond its range is not taken. What a planted foot then misses is given to the hips
  (`root.position`, four decimals), so feet and hands hold, and the hips are where rounding puts them.
- Decided, rolls: no `twist` is written for a bone whose roll is free, but where the roll formula would turn the bone over in
  the picture; there the roll it had is written. Without a sound way to do that the bone may turn over by up to 30 degrees,
  and a pull that would turn it further stops. A forearm that shows its roll by a hand given in joint angles gets its `twist`.
- Decided, what holds what: pulling a hand releases wrist and fingertips together, a foot likewise. A planted elbow holds the
  upper arm, a planted hand lets the elbow only swing about the line to the shoulder. A planted part of the trunk holds the
  hips. Shoulders, chest, waist and neck cannot be pulled.
- Decided, claims: a pull does not stop for `expect`. It asks whether a body can do that, not whether it is still this asana.
  The claims came later (E6-06): with the hips of virabhadrasana-b 10 percent lower the back knee has to bend over its planted
  foot, so lint says that `straight: kneeR` is false. That is right, and the test holds exactly this one line.
- Decided, `extends`: a variation is refused, as in `mirrorPose`. It says only a part of the body, so it is made whole first.
- Known: props do not stop a pull. A hand goes through a wall or a block; only the floor holds. Of the bundled poses one has a
  prop besides the mat, a wall.
- Known: a foot lifted off can let a grounded figure settle by up to 3.5 percent (what lint leaves a floor contact) onto a
  part that was a little above the floor. That moves the planted parts too: the figure rests on the floor and nowhere else.
- Decided in E9-17, `start`: whole degrees move a planted part a little in every call, and over the many calls of a finger that added up to
  5.8 percent of the height. With the pose from which the pull began in `start`, what is planted keeps its place from there: over 8, 20,
  45 and 80 calls on every bundled pose it was off by 1 percent at most. Without `start` that holds for one call.
- Decided in E9-17, the sole of a planted foot tips (`tip.ts`): by up to 5 degrees per call about its own length, only where the hips could
  not go on otherwise, and it is written as its `twist`. Before, the hips of virabhadrasana-b stopped after 0.4 to 1.7 percent of the
  10 when a finger went there in small steps, because the back ankle stands at the end of its range. In one call it always worked.
- Decided in E9-17, a joint of a planted limb may be up to half a degree beyond its range before it is rounded. Lint finds no fault
  below one degree, and what rounding had left held the hips fast after a few calls.
- Repaired after E9-17: a foot that was pulled straight down stopped 3.8 percent above the floor. For a target exactly on the floor the six nearest
  roundings can all be a hair below it, and none was left. Only roundings that the floor and the turn allow are counted now.
- Known: on 3,488 pulls (every bundled pose, eight parts, up or aside and then to the floor or back) 54 stop although a target 1 percent beside theirs gets
  the part more than 1.2 percent nearer. Rounding is not the reason: with 400 roundings instead of 6 it is as many. A joint is at its end on the straight
  way, and a little beside it the limb gets past. The repair would be to look for a way around when a pull is blocked: a search in every blocked call, so it
  costs time just where a pull is slow already.
- Known: about 1 of 1,000 sound arms gets a false warning of lint for the wrist, by at most 6 degrees (`handL` flexion 81 to
  86 of 80), because the search in `limb-fit.ts` ends beside the way that is sound, with the forearm turned the other way. A
  pull can lead into such a pose. Example: upperArmL 53/84, forearmL 175/64, handL -168/-19. The elbow had the same and is
  repaired here (`rollsOntoHinge`); doing it for the wrist changes the list of E6, so it is a ticket of its own.
- Known: a limb that lint finds fault with before the pull can afterwards have the same fault under another joint's name.
- Proof: tests: lowering the hips of virabhadrasana-b by 10 percent keeps both feet in place and leaves
  a body that is possible: no finding but the claim about the back leg; 1,000 small random drags never change any angle by more than 15 degrees per step; one call
  takes under 2 ms in Node on the development machine (the concept asks for under 8 ms on a phone).
- Measured on the development machine, with other jobs running (32 small pulls on each of the 108 poses, the best of 9 runs of
  each): median 0.3 to 0.45 ms, 95 percent under 1.8 ms, 2 to 4 percent over 2 ms, the slowest 7 to 10 ms, depending on the
  load. **So the 2 ms hold for the usual pull and not for the worst.** Slow are hips over planted limbs, and limbs that lint finds fault with before the pull, where
  every way to lie is searched. No test fails on a slow machine. E9-17 measures on a phone.
- Depends on: E2-11, E4-06, E5-18. Size: L.

### E5-20 Borrow a body part from another asana
- Goal: `borrowRegion(pose, donor, region)` copies arms, legs, upper body or head from one pose to another.
- Why: "arms from Tree" is how teachers talk. Every pose is data per bone, so no second kind of preset is
  needed.
- Files: `src/edit/borrow.ts` (new), `tests/edit/borrow.test.ts` (new).
- Steps: the region is transferred relative to the chest (arms, head) or the pelvis (legs), so arms fit a
  tilted trunk; only bones of the region change.
- Decided: the chest carries arms (with the collarbones) and head (neck and head); the pelvis carries legs
  (with the hip bones) and upper body (everything above the pelvis). The pelvis is in no region: a fold or tilt
  that a pose has in `root` or `pelvis` stays with that pose.
- Decided: `contact` stays as it is, like props, annotations and names. Which parts are meant to touch the
  floor is the author's word. When a borrowed hand or foot no longer does, `validatePose` says
  `contact-off-ground` for it, and the Studio offers the fix of E5-21. The solver grounds the figure again, so
  borrowed legs change its height.
- Found: the knee and elbow check reads a coin toss for a limb that bends exactly sideways to its hinge axis, as
  the front knee of virabhadrasana-b does (80 degrees measured as 80 or as -80, from the last bit). Borrowed
  onto a trunk or pelvis that is turned, such a limb can get a false `joint-range` error. Six bundled donors
  have it: virabhadrasana-b, viparita-virabhadrasana, utthita-parsvakonasana, skandasana,
  prasarita-padottanasana-a and parivrtta-janu-sirsasana. With the roll formula of E3-08 the sign is clear in all of them; for
  parivrtta-janu-sirsasana only with the twist that ticket writes on upperArmR.
- Proof: test: arms of vrksasana on virabhadrasana-b change only arm bones, and the hands are in the same
  place relative to the chest as in the donor.
- Depends on: E2-11. Size: M.

### E5-21 Two one-tap fixes
- Goal: `reachContact(pose, landmark)` moves a hand or foot the shortest way to the floor, and
  `limitJoint(pose, bone)` brings a joint back into its range.
- Why: the Studio's body check offers a fix with every warning.
- Files: `packages/engine/src/edit/`: `reach-contact.ts` and `limit-joint.ts` (the two functions), `fix.ts` (what they return),
  `put-at.ts` (a hand or foot to a place the limb reaches), `limited.ts` (one joint), `carry.ts` (what hangs on it), `put-back.ts`
  (what was on the floor). `drag.ts` and `limb.ts` share the table of limb points. Tests beside the two functions, and
  `tests/edit/reach-contact.test.ts` and `tests/edit/limit-joint.test.ts` for what needs the bundled poses.
- Decided, what they return: a `PoseFix`, either `{ fixed: true, pose }` or `{ fixed: false, reason, raised }`. A fix that does half
  of it does not exist. The reasons: `no-fault` (lint does not find this fault, so also a point that `contact` does not name),
  `not-hand-or-foot` (elbow, knee, trunk, head), `out-of-reach`, and `new-fault` with the findings in `raised`. An error is thrown
  for a variation only, as in `dragLandmark`: it is made whole first.
- Decided, a new finding: another code, joint, channel, landmark or line of `expect`, or a warning that became an error. A claim
  that becomes false counts, unlike in a pull, because a fix beside one warning must not make the next. So does `side-needless`: a
  figure with `shows` whose lifted foot would come down exactly beside the other one is refused with that finding.
- Decided, `reachContact`: `dragLandmark` pulls to the point straight below. Where the limb is too short, that is the nearest point
  of the floor it reaches. If a joint, the trunk or a claim is in the way, 24 places around are tried, 5, 10 and 20 percent of the
  height away, the nearest first.
- Decided, how it comes to rest: no pull goes below the floor, so the floor stays where it is and the target with it. Whole degrees
  lifted the figure by 0.023 percent of its height at most in the cases below, and it settled by 0.06 percent at most. The point ends
  where lint takes it for a contact, up to 3.5 percent above the floor (530 of 628 within 0.25 percent). A second call finds `no-fault`.
- Decided, `limitJoint`: each angle beyond its range goes to the end of it, the others stay. Joint angles stay joint angles and a
  direction stays one, in whole degrees; `twist` is written only where the roll shows. A limb that is brought back to the floor gets
  directions, as from every pull.
- Decided, what hangs on the joint: it goes along as one piece, as when a teacher moves a hip and the leg comes with it. Then hands,
  feet, elbows and knees that were on the floor go back to their place, and none goes below the floor. When the pelvis tilts, legs
  given by directions stay where they stand. If this brings a new finding, two other ways are tried: nothing is put back, and then
  what hangs on the joint keeps its directions.
- Decided, `neck`: it stands for the whole neck, as in lint. Neck and head turn back as one.
- Decided, both sides: a figure that is the same on both sides is repaired on both, or it would need a `shows`.
- Measured on the 108 bundled poses with planted faults. `reachContact`: 628 of 659 hands and feet pulled off the floor in four
  directions go down, 13 are `out-of-reach`, 18 `new-fault`, nearly all because a claim would be false. `limitJoint`, every fifth
  end of every range of every joint, 15 degrees beyond it: 2,328 of 2,396 given by angles and 1,655 of 1,702 by directions, the
  others `new-fault`. The faults that the library has of its own are harder: 59 of 130. In the others a hand, a foot or the seat
  would leave the floor, or a claim would be false (`E6-lint-findings.md` lists the faults).
- Known: a fix takes 20 to 60 ms on the busy development machine, and up to 0.9 s where every way is tried in vain. Nearly all of it is
  lint. So the Studio should ask for a fix when the line of the body check opens, and not on every frame of a pull.
- Known: a knee or an elbow that should be on the floor has no fix. 89 of the 469 floor contacts of the library are one.
- Proof: test: after `reachContact` the `contact-off-ground` issue for that landmark is gone and no new
  issue appears; after `limitJoint` the range issue is gone and no new one appears.
- Depends on: E5-19, E4-15. Size: S.
