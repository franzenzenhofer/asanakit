# Anatomical reference for the muscles of asanakit (2027-01-01)

Measured at commit 06ac0522 (branch wt-next). Nothing in the repository was changed. Licence comments are a reading of the pages, not legal advice.

## Recommendation

**BodyParts3D 4.0 (Database Center for Life Science, Japan), under CC BY 4.0.** It has surface meshes of the bones and of each muscle of one adult man. Its licence allows measuring, shipping numbers and shipping changed shapes in an app, with this credit:
"BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International".

Two limits:

- It has no latissimus dorsi, rectus abdominis, internal oblique or transversus abdominis (searched in `isa_parts_list_e.txt`). For those four this trial used Ecorche, which takes them from Z-Anatomy (CC BY-SA 4.0). **Use them for measuring only, never ship their shapes.** The tint that tells tendon from flesh is from Ecorche too.
- It is one man. It gives a place, not a range between people.

For the second question (longer or shorter in a pose) add the **Rajagopal 2016 OpenSim model (MIT)**: muscle paths as points on bones, legs only.

## 1. Candidates and licences

(a) measuring only, (b) shipping derived numbers, (c) shipping derived shapes in an app.

| Model | Contains, format, size | Maintained | Licence, read at | (a) | (b) | (c) |
|---|---|---|---|---|---|---|
| **BodyParts3D 4.0** | Surface meshes of bones and muscles with FMA ids, OBJ in mm, 143 MB. No paths, no moment arms | Static data. Licence page of 2025-02-27, archive file dated 2026-11-27 | CC BY 4.0: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html . Older copies say CC BY-SA 2.1 Japan; the OBJ header looked at points to the page above | yes | yes, with credit | yes, with credit and a note of the changes |
| Z-Anatomy | Blender atlas built on BodyParts3D, with the missing muscles, 87 MB zip | Active (push 2026-12-28) | CC BY-SA 4.0, and "For the models and code shared from 2027, you may not use the material for commercial purposes": https://docs.google.com/document/d/1peWW_7IiVgTTAwcI_auv38YSJ6qGWRuTMxzzhkRpXIk/edit , linked from https://github.com/Z-Anatomy/Models-of-human-anatomy/blob/master/License.txt | yes (versions before 2027) | my inference: single measurements yes. They count exported pictures as derivatives | no: they ask for the code of the app under the same licence, or a paid licence |
| Ecorche | 634 named meshes, both sources merged, glTF, 14 MB | Active (push 2027-01-01) | CC BY-SA 4.0 for the model, MIT for the code: https://github.com/Charleeh/ecorche/blob/main/LICENSE.md | yes | as Z-Anatomy | no, unless the result is CC BY-SA too |
| Open3DModel (AnatomyTOOL) | Reworked Z-Anatomy, .blend and .glb by region | Active (regions added up to December 2026) | CC BY-SA 4.0: https://anatomytool.org/open3dmodel | yes | as Z-Anatomy | no, same reason |
| OpenSim Rajagopal 2016 | Skeleton and 80 leg muscle paths with wrapping; trunk and arms have motors, no muscles. XML, 0.9 MB | Kept in https://github.com/opensim-org/opensim-models | MIT: https://simtk.org/projects/full_body | yes | yes, keep the notice | yes, but it has lines and no muscle shapes |
| OpenSim full body with thoracolumbar spine and ribs | Paths of trunk muscles. Not downloaded | Page lists v2.0 for OpenSim 4 | MIT: https://simtk.org/projects/spine_ribcage . Some muscles come from an older upper limb model; the terms of that one were not checked | yes | yes | lines only |
| OpenSim full body lumbar spine | Trunk muscle paths. Not downloaded | Not checked | Two packages, one CC BY 4.0, one "only for non-commercial, academic work": https://simtk.org/projects/fullbodylumbar | yes | only the CC BY one | only the CC BY one, lines only |
| MyoSuite / myo_sim | MuJoCo full body, 416 muscle paths, moment arms can be computed | Very active | Apache 2.0: https://github.com/MyoHub/myo_sim/blob/main/LICENSE . Its arm comes from MoBL-ARMS, "solely for non-commercial purposes": https://simtk.org/projects/upexdyn | yes | legs and trunk yes, arm doubtful | legs and trunk yes (lines), arm no until cleared |
| MakeHuman / MPFB | Skin mesh and rigs. My inference: no single muscles | MPFB active, MakeHuman last pushed 2024-08 | Assets CC0, code GPL 3 (MPFB) and AGPL (MakeHuman): https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md | no use for muscles | yes | yes: a candidate for a better skin |
| SMPL family, SKEL | Body skin; SKEL adds a skeleton. My inference: no muscles | SKEL active | Non-commercial research, education and art only: https://smpl.is.tue.mpg.de/modellicense.html and https://github.com/MarilynKeller/SKEL/blob/master/LICENSE.txt | not for a product | no | no |
| AnyBody AMMR | Full body model for the AnyBody software | Active | AnyBody's own software licence: https://github.com/AnyBody/ammr/blob/master/LICENSE | not without their agreement | no | no |
| Visible Human (NLM) | Image slices of a man and a woman. No meshes | Static | No licence needed since July 2019, terms ask for credit: https://www.nlm.nih.gov/research/visible/getting_data.html (read only as a search extract) | after segmenting it | yes | yes, with a lot of work |

**App Store.** CC licences forbid technical locks that restrict what a recipient may do with the licensed material (https://creativecommons.org/licenses/by/4.0/legalcode.en , section 2(a)(5)). My inference: with CC BY, ship changed shapes, show the credit in the app, and keep the same data open in the public repository. With CC BY-SA the ban covers the adapted shapes too (https://creativecommons.org/licenses/by-sa/4.0/legalcode.en , section 3(b)(3)), which does not fit the App Store.

## 2. Method

### Place: realistic, works now

1. Joint centres from the bones of the model: a sphere fitted to the heads of femur and humerus (radius 22.8 and 23.0 mm), and the middle between the two sides of the bone ends for knee, elbow, wrist and ankle.
2. Every surface point of a muscle becomes `t` (share of the bone) and an angle round it, the same two numbers `stripsOf` makes of our table. 0 is the front, 90 the outer side, 180 the back, -90 the inner side.
3. Limbs are centred in their flesh at each level, because ours are. The trunk is an ellipse with the half axes of the model at that height, as `trunkRing` has it.
4. In cells of 0.025 bones by 6 degrees: which muscle is outermost, and which are there at any depth. Our strip at rest is laid into the same cells. The difference is the error.
5. Tendon is left out, by the tint of Ecorche, because our patches show flesh.

The bones fit, so relative places can be compared (share of stature, model / ours): thigh 0.241 / 0.245, shin 0.235 / 0.245, upper arm 0.156 / 0.165, forearm 0.145 / 0.145. On the trunk `along` counts our bones from the hips: 1 is our waist (L3 in the model), 2 is where our thorax begins (about T9), 3 the line of the shoulders.

**How sure.** One cell is the resolution. Without centring in the flesh, angles move by up to 7 degrees (tibialis anterior 13). On Ecorche instead of BodyParts3D the six muscles move by at most 3 degrees and 0.05 bones; both have the same source, so this tests the scripts and not the anatomy. The independent Rajagopal model agrees roughly in the attachments looked at: gluteus maximus on the femur at 0.14 to 0.35 (here 0.15 to 0.31), semitendinosus on the tibia at 0.13 to 0.19 (here 0.12 to 0.27), semimembranosus at 0.11 (here 0.10 to 0.19).

### Length in a pose: realistic for some muscles, as a check of the lists

Put the attachments on our solved bones and compare the path with the one at rest. Tried on all 154 poses, with straight lines and a point where the muscle runs over a joint (`lengths.py`). The attachments in it were rounded by hand from the measurement. Counted are body sides that a pose names as stretched:

| Muscle | Named stretched | Path at least 5 % longer | Shorter than at rest | Verdict |
|---|---|---|---|---|
| hamstrings | 88 | 88 | 0 | usable |
| erector spinae | 79 | 79 | 0 | usable |
| latissimus | 70 | 70 | 0 | agrees, but 167 of the 217 sides that name it nowhere get longer too, so it separates little |
| quadriceps (path of the rectus femoris) | 26 | 22 | 1 (janu-sirsasana-b, right) | usable |
| gluteus maximus | 137 | 114 | 13, many of them lotus legs | one line is too simple for a turned thigh |
| deltoid | 6 | 0 | 6 | not usable with one line: it has three parts |

It finds a muscle named stretched whose path is short, and a long one that nobody named, such as the hamstrings in ananda-balasana (+20 %) and parighasana left (+27 %). Those are candidates for a look, not proven errors.

**It cannot tell what is engaged.** That needs load: gravity, what touches the floor, and how the muscles share the work. A muscle can work while it is long, short or still. OpenSim can estimate it from ground forces; that is a model result, not a measurement. Length also does not say how stretched a muscle feels, which depends on the person.

## 3. First trial: six muscles

Each cell says ours / model (difference). `t` is a share of the bone, on the trunk it is `along`. An end is where a patch is at least a quarter of its full width, by the same rule on both sides. Width is the median over the middle half. On the trunk, widths are in lengths from hip to shoulder. 1.10 on a limb and 4.00 on the trunk are the edge of the measured area: the muscle goes on.

| Muscle, on | Begins, ours / model (off by) | Ends, ours / model (off by) | Width in bone lengths, ours / model (off by) | Width round the bone, ours / model | Middle, ours / model (off by) | Ours on the right muscle | Its area we cover |
|---|---|---|---|---|---|---|---|
| quadriceps, thigh | 0.15 / -0.10 (+0.25) | 0.95 / 1.10 (-0.15) | 0.34 / 0.39 (-12%) | 141 / 138 | 12 / 54 (-42) | 72% | 51% |
| hamstrings, thigh | 0.17 / 0.20 (-0.03) | 0.93 / 1.10 (-0.18) | 0.35 / 0.37 (-6%) | 138 / 138 | 171 / -164 (-25) | 75% | 68% |
| gluteus, trunk | 0.00 / -0.57 (+0.57) | 0.62 / 0.55 (+0.07) | 0.34 / 0.29 (+17%) | 66 / 72 | 137 / 139 (-2) | 74% | 41% |
| gluteus, thigh | 0.00 / -0.28 (+0.28) | 0.20 / 0.28 (-0.08) | 0.34 / 0.37 (-10%) | 114 / 102 | 149 / -178 (-33) | 66% | 29% |
| deltoid, upper arm | -0.12 / -0.12 (+0.00) | 0.45 / 0.40 (+0.05) | 0.50 / 0.76 (-34%) | 180 / 243 | 90 / 92 (-2) | 97% | 71% |
| latissimus, trunk | 0.82 / 0.75 (+0.07) | 2.52 / 2.55 (-0.02) | 0.22 / 0.33 (-34%) | 60 / 66 | 120 / 131 (-11) | 70% | 75% |
| erectorSpinae, trunk (any depth) | 0.38 / 0.42 (-0.05) | 2.73 / 3.95 (-1.23) | 0.11 / 0.17 (-35%) | 24 / 42 | 162 / 149 (+13) | 94% | 70% |

- Gluteus maximus lies on both parts. Its true ends are the upper one on the trunk (0.62 / 0.55) and the lower one on the thigh (0.20 / 0.28). The other two only say where the parts overlap.
- Erector spinae lies under latissimus and trapezius, so it is compared at any depth.
- Latissimus is from Ecorche / Z-Anatomy. With its tendon sheet it begins at 0.42.

The quadriceps level by level (`levels.py`), middle and width in degrees:

| At t | 0.2 | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.9 |
|---|---|---|---|---|---|---|---|---|
| model | 72 (108) | 75 (126) | 75 (138) | 60 (144) | 54 (144) | 45 (162) | 36 (156) | 33 (162) |
| ours | 27 (78) | 24 (108) | 21 (126) | 15 (138) | 12 (144) | 6 (156) | 0 (156) | -3 (126) |

## 4. Every other muscle

| Muscle, on | Begins, ours / model (off by) | Ends, ours / model (off by) | Width in bone lengths, ours / model (off by) | Width round the bone, ours / model | Middle, ours / model (off by) | Ours on the right muscle | Its area we cover |
|---|---|---|---|---|---|---|---|
| rotatorCuff, trunk (any depth) | 2.20 / 2.27 (-0.07) | 2.90 / 3.17 (-0.27) | 0.18 / 0.21 (-14%) | 54 / 42 | 123 / 120 (+3) | 65% | 49% |
| biceps, upper arm | 0.20 / 0.23 (-0.02) | 0.90 / 1.02 (-0.12) | 0.41 / 0.29 (+44%) | 168 / 108 | -0 / -10 (+10) | 60% | 89% |
| triceps, upper arm | 0.15 / 0.12 (+0.02) | 0.95 / 1.05 (-0.10) | 0.44 / 0.43 (+1%) | 174 / 186 | -180 / -160 (-20) | 84% | 73% |
| forearmFlexors, forearm | 0.05 / 0.00 (+0.05) | 0.80 / 1.10 (-0.30) | 0.37 / 0.38 (-2%) | 168 / 186 | 0 / -43 (+43) | 74% | 47% |
| pectoralis, trunk | 2.12 / 1.98 (+0.15) | 3.00 / 3.12 (-0.12) | 0.25 / 0.39 (-36%) | 60 / 81 | 37 / 42 (-5) | 100% | 58% |
| trapezius, trunk | 2.30 / 2.15 (+0.15) | 3.98 / 4.00 (-0.02) | 0.18 / 0.20 (-11%) | 54 / 48 | 152 / 152 (+0) | 90% | 58% |
| serratus, trunk | 1.82 / 1.65 (+0.18) | 2.35 / 2.45 (-0.10) | 0.14 / 0.11 (+26%) | 36 / 24 | 72 / 87 (-15) | 48% | 48% |
| rectusAbdominis, trunk (any depth) | 0.30 / -0.12 (+0.42) | 2.05 / 2.08 (-0.03) | 0.11 / 0.15 (-27%) | 24 / 36 | 11 / 18 (-7) | 99% | 40% |
| obliques, trunk | 1.10 / 0.12 (+0.98) | 1.93 / 2.02 (-0.10) | 0.21 / 0.47 (-56%) | 60 / 114 | 59 / 51 (+8) | 97% | 24% |
| hipFlexors, trunk (any depth) | 0.00 / -0.38 (+0.38) | 0.55 / 1.57 (-1.02) | 0.17 / 0.12 (+37%) | 30 / 54 | 44 / 107 (-63) | 20% | 7% |
| hipFlexors, thigh (any depth) | -0.03 / -0.30 (+0.27) | 0.15 / 0.15 (+0.00) | 0.18 / 0.16 (+14%) | 66 / 111 | -9 / -10 (+1) | 95% | 8% |
| adductors, thigh | 0.05 / 0.00 (+0.05) | 0.60 / 0.85 (-0.25) | 0.20 / 0.11 (+87%) | 72 / 36 | -78 / -66 (-12) | 76% | 51% |
| gastrocnemius, shin | 0.05 / -0.03 (+0.08) | 0.62 / 0.68 (-0.05) | 0.29 / 0.43 (-33%) | 156 / 204 | 180 / -151 (-29) | 93% | 60% |
| tibialisAnterior, shin | 0.07 / 0.12 (-0.05) | 0.72 / 1.00 (-0.28) | 0.16 / 0.10 (+58%) | 90 / 54 | 32 / 42 (-10) | 53% | 73% |

Which muscle of the model is which of ours:

| Ours | In the model |
|---|---|
| rotatorCuff | supraspinatus, infraspinatus, teres minor, subscapularis |
| biceps, triceps | biceps brachii (2 heads), triceps brachii (3 heads) |
| forearmFlexors | flexor carpi radialis and ulnaris, palmaris longus, flexor digitorum superficialis and profundus, flexor pollicis longus, pronator teres |
| pectoralis | pectoralis major (3 parts) |
| trapezius | trapezius (3 parts) |
| serratus | serratus anterior |
| rectusAbdominis | rectus abdominis (Ecorche). Ours is one patch for both sides, so its half is compared |
| obliques | external oblique, internal oblique (Ecorche) |
| hipFlexors | psoas major, iliacus |
| adductors | adductor longus, brevis, magnus, minimus, gracilis, pectineus |
| gastrocnemius | gastrocnemius (2 heads), without the soleus |
| tibialisAnterior | tibialis anterior |
| quadriceps | rectus femoris, vastus lateralis, medialis, intermedius |
| hamstrings | biceps femoris (2 heads), semitendinosus, semimembranosus |
| gluteus | gluteus maximus only |
| deltoid, latissimus | deltoid (3 parts), latissimus dorsi (Ecorche) |
| erectorSpinae | iliocostalis, longissimus, spinalis thoracis |

The angle misleads for the hipFlexors on the trunk, because they lie near its middle. Seen from the front (`deep_places.py`) they are in place: ours reaches from 0.040 to 0.085 statures beside the middle at the top, the iliacus from 0.045 to 0.073. Ours leaves out the psoas above the pelvis, which goes up to 1.6.

## 5. Errors, ranked

None is on the wrong bone, or on the left instead of the right. All are in `packages/engine/src/anatomy/muscles.ts`, except number 4.

1. **quadriceps: 42 degrees too far to the inner side**, 51 at t 0.3. A quarter of the patch lies on the sartorius, and the outer thigh (vastus lateralis) stays empty. `lateral` has to grow, most at the top.
2. **forearmFlexors: 43 degrees too far to the thumb side.** 24 % lies on the brachioradialis. They belong on the front and the inner side.
3. **obliques: cover 24 % of the visible muscle.** They begin at 1.10 and should begin near 0.12, and their width is less than half.
4. **Layer: the order of the lists decides which muscle lies on top** (`usesOf` in `packages/engine/src/render/body/muscle-regions.ts`, used by the picture and by `muscle-sheets.ts`). For seven pairs whose order in the body is known, the 154 poses name both 158 times, and 50 times the deeper one goes on top: triceps over deltoid in adho-mukha-svanasana, erector spinae over latissimus in virabhadrasana-a, hamstrings over gluteus in setu-bandha-sarvangasana (`draw_order.py`). Counted by name, not by whether the patches meet. The comment in `muscles.ts` says the deltoid lies over others.
5. **rotatorCuff: about 0.3 of the thorax bone too low.** Half of it lies on latissimus and teres major.
6. **gastrocnemius: 29 degrees too far out and a third too narrow.** The inner side stays empty.
7. **biceps: 44 % too wide.** It covers the brachialis beside it.
8. **tibialisAnterior: 58 % too wide.** 47 % lies beside the muscle, 20 % of it on the soleus.
9. **gluteus: 23 % of the upper part lies on the gluteus medius, and the lower part is 33 degrees too far out.** The label "Glutes" may mean both; the Latin name says maximus only.
10. **rectusAbdominis: 27 % too narrow, and begins at 0.30** where the muscle begins at -0.12. A width near 0.09 instead of 0.06 would fit.
11. **serratus: 15 degrees too far to the front**, a third of it on the obliques.
12. **erectorSpinae: 35 % too narrow, and ends at 2.73** where the muscle goes on into the neck.
13. **latissimus: 11 degrees too far forward and a third too narrow**, 20 % on the obliques. It has no piece on the upper arm, where the muscle ends at t 0.22 to 0.34. The pectoralis has none either.
14. **hamstrings: 25 degrees too far out**, 17 % on the vastus lateralis. Belongs with number 1.
15. **adductors: too wide below t 0.4** (right at 0.2 to 0.3). **deltoid and pectoralis: about a third too narrow**, in the right place.
16. **trapezius: its lower tip is at 2.0.** The comment in the file says it reaches the last thoracic vertebra, which is at 1.5.

Right as they are: the width of the triceps (1 % off), the middle of the deltoid and of the trapezius.

Beside the muscles: our hip joints are 0.085 statures from the middle, those of the model 0.051 (`packages/engine/src/core/rig.ts`). That moves everything at the seat and the groin.

## 6. Run it again

Scripts: `anatomy-scripts/`. This run is in `results/` there, with the map `bp3d.png` (the body unrolled: colours are the model, lines are ours). DATA is a folder for downloads. Python needs numpy, scipy and matplotlib.

```
python3 -I fetch_model.py DATA            # about 5 minutes, only the meshes needed
# from the repository:
node_modules/.bin/tsx --conditions=asanakit-source SCRIPTS/export-ours.mts REPOSITORY ours.json
python3 -I measure.py DATA ours.json bp3d.json   # "bodyparts whole" at the end: with tendons. "ecorche": the other model
python3 -I table.py bp3d.json
python3 -I levels.py bp3d.npz
python3 -I draw_maps.py bp3d.npz bp3d.png
python3 -I deep_places.py DATA ours.json
python3 -I lengths.py ours.json lengths.json
python3 -I draw_order.py ours.json
```

`export-ours.mts` reads internal files of the engine by path, so it breaks when they move.

## 7. Not confirmed

- How much the places vary between people: one body was measured.
- How true the tendon tint is. It is a choice of the author of Ecorche. With tendons kept, of the six only latissimus and erector spinae move by more than one cell.
- The trunk scale: from hip to shoulder ours is 0.27 statures, the model 0.295. Heights were stretched evenly.
- Bent poses: only the rest pose was compared for place.
- Rajagopal was compared by hand on its path points, not by a script.
- The OpenSim trunk models were judged by their pages; the files were not opened.
