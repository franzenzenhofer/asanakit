# What lint finds in the bundled poses

Every joint of a bundled pose that lint finds outside its range, for the pose tickets of `E6-pose-library-quality.md`.
Written with E4-06, which made lint measure aimed bones. `tests/library/lint-findings.test.ts` compares this table with
lint in both directions: a finding that is not here fails, and so does a line whose pose is repaired. Take the line out in the
commit that repairs the pose. Never add one for a pose you changed, unless the finding is true of the asana. Then say why below.

- **Bone** is the bone the joint moves: `thighL` is the left hip, `shinL` the left knee, `footL` the left ankle. `neck` is the
  whole neck, the head against the chest.
- **Angle** and **Range** are in whole degrees and have the sign they have under `joints`: `flex`, `abduct` and `twist` are positive
  for flexion, abduction and external rotation. A range of 0 to 0 is a movement the joint does not have.
- One wrong bone gives several lines. When the pelvis or a thigh is wrong, look at it first: the lines of the shin and the foot
  mostly go with it.
- A line says that no body does this, or few. It does not say which bone to change.

Every line below is a warning, and all of them are one finding: a folded leg that is turned out further than a hip alone can
(`leg-turned-out`, E6-20). A sound figure has no line here. An angle more than 10 degrees outside its range is an error,
for an aimed joint as for an authored one, and a bundled pose with an error does not pass.

Why the folded leg stays a warning, and is no error:

- The hips of a Lotus, and of the few other legs below, turn out 78 to 111 degrees in this rig, and 75 is the end of the range. Most are more
  than 10 beyond, so the plain rule would call the Lotus impossible. People sit in it.
- In a body the hip, the knee and the ankle share the turn (https://www.yoganatomy.com/lotus-pose-anatomically-possible/). The knee of the
  rig does not give sideways, so the whole turn is measured at the hip. How much each joint gives, nobody has measured.
- So the rule is about the figure and not about a name: the knee is folded by 90 degrees or more, and the thigh is turned out, up to
  115 degrees, the number teachers give for a Lotus whose knees do not turn. That limit is a judgement and no measurement. Beyond it, or with a
  knee that is less folded, or turned in, it is an error like any other.
- It is still said, and never silent: few legs do this, and a knee must not be forced.

Since the outside review of 2026-12 a knee counts as on the floor only when its surface is there. To bring it down, the half of the pelvis
on that side tilts by up to 20 degrees in some of these poses, inside its range, and that share of the turn is then no longer measured at
the thigh. The leg is turned out as far as before in the room. So some numbers fell, and three lines are gone: padmasana thighR,
garbha-pindasana thighR and marichyasana-b thighL.

With the narrower hips of 2027-01-02 (E13-04) the thighs of a Lotus turn out a little less, and three more lines are gone: baddha-padmasana
thighR, garbha-pindasana thighL and yoga-mudra thighR. The numbers in the reasons below are of the figures before.

Findings that are true of the asana and stay:

- padmasana, thighL (E6-07). The figure is a Lotus, and with a level pelvis its hips turned out 106 and 105 degrees. A search over all
  joints of the legs, the others inside their ranges and the hips on the floor, says what the rig needs: ankles level with the
  axis of the opposite thigh from 95 degrees on, 0.035 above it from 105 on. With 75 the feet do not get there.
  That fits the "approximately 115 degrees" of https://en.wikipedia.org/wiki/Lotus_position, a number that, according to
  https://www.yoganatomy.com/lotus-pose-anatomically-possible/, nobody has measured.
  The range stays at 75. The largest turn measured in 48 adults sitting cross-legged is 82
  (https://pmc.ncbi.nlm.nih.gov/articles/PMC8276444/), so no source supports more for every pose. Our inference: in a body the knee
  and the ankle give the rest. The knee of the rig does not give sideways, so all of it shows at the hip. The same is true
  of every pose with a leg in Lotus.
- parvatasana, thighL (E14-06). The legs of padmasana to the degree, with the arms up.
- sanmukhi-mudra, thighL (E14-13). The legs of padmasana to the degree, with the hands before the face.
- supta-vajrasana, thighL and thighR (E14-07). The legs of baddha-padmasana, with the trunk bent back.
- vatayanasana, thighR (E14-09). One leg in half Lotus, its foot on top of the other thigh, for the reason given for padmasana.
- karandavasana, thighL (E14-08). The legs of padmasana, carried on the upper arms.
- bharadvajasana-ii, thighR (E14-07). One leg in half Lotus, for the reason given for padmasana.
- agnistambhasana, thighL and thighR (E6-12, run b). Both thighs and both shins lie nearly level, one shin on the other, so the front of
  the thigh faces outward: 90 degrees of turn in this rig when all is level, whatever way the knees point. With 82 and 79 the upper
  knee stands 0.10 above the ankle below it and the two shins cross instead of lying on each other. As in Lotus, we infer that the
  knee and the ankle of a body give the rest.
- gomukhasana, thighL and thighR (E6-12, run b). The seat is on the floor between the feet, the knees are stacked and each shin goes out
  flat to the other side. With 75 at both hips the seat stays 0.055 above the floor, and one sees it. The same inference.
- matsyasana, thighL and thighR; ardha-baddha-padma-paschimottanasana, thighR; marichyasana-d, thighL (E6-10). The
  same leg in Lotus, turned out 91 to 106 degrees, for the reason given for padmasana.
- ardha-baddha-padmottanasana, thighR (E6-16). The same leg in Lotus, standing.
- garbha-pindasana, thighL, and kukkutasana, thighL and thighR (E6-16). The same Lotus with the knees drawn up, turned out 81 to 91 degrees.
- baddha-padmasana, yoga-mudra, utpluthih, urdhva-padmasana and pindasana, thighL and thighR (E6-16). The Lotus of padmasana, bound, lifted or
  upside down, turned out 80 to 106 degrees. With less the feet lie behind the thighs and not on the front of them.
- janu-sirsasana-c, thighR (E6-16). The knee lies on the floor and the foot stands upright on its toes beside it, heel up. A search over
  the hip, the knee and the ankle, the seat on the floor, says what the rig needs: up to 100 degrees at the hip the heel stays 0.03 to
  0.05 above the floor and the foot lies on its side, from 109 on the heel is 0.07 to 0.08 up and the foot stands. AYD speaks of "a unique
  rotational demand on the tibia" (https://ayd.yoga/primary-series/janu-sirsasana-c):
  as in Lotus, we infer that the knee and the ankle of a body give the rest.

| Pose | Bone | Channel | Angle | Range |
|---|---|---|---|---|
| agnistambhasana | thighL | twist | 82 | -65 to 75 |
| agnistambhasana | thighR | twist | 86 | -65 to 75 |
| ardha-baddha-padma-paschimottanasana | thighR | twist | 103 | -65 to 75 |
| ardha-baddha-padmottanasana | thighR | twist | 93 | -65 to 75 |
| baddha-padmasana | thighL | twist | 78 | -65 to 75 |
| bharadvajasana-ii | thighR | twist | 97 | -65 to 75 |
| gomukhasana | thighL | twist | 77 | -65 to 75 |
| gomukhasana | thighR | twist | 77 | -65 to 75 |
| janu-sirsasana-c | thighR | twist | 98 | -65 to 75 |
| karandavasana | thighL | twist | 76 | -65 to 75 |
| kukkutasana | thighL | twist | 81 | -65 to 75 |
| marichyasana-d | thighL | twist | 89 | -65 to 75 |
| matsyasana | thighL | twist | 77 | -65 to 75 |
| matsyasana | thighR | twist | 86 | -65 to 75 |
| padmasana | thighL | twist | 84 | -65 to 75 |
| parvatasana | thighL | twist | 84 | -65 to 75 |
| pindasana | thighL | twist | 104 | -65 to 75 |
| pindasana | thighR | twist | 99 | -65 to 75 |
| sanmukhi-mudra | thighL | twist | 84 | -65 to 75 |
| supta-vajrasana | thighL | twist | 88 | -65 to 75 |
| supta-vajrasana | thighR | twist | 84 | -65 to 75 |
| urdhva-padmasana | thighL | twist | 106 | -65 to 75 |
| urdhva-padmasana | thighR | twist | 97 | -65 to 75 |
| utpluthih | thighL | twist | 101 | -65 to 75 |
| utpluthih | thighR | twist | 97 | -65 to 75 |
| vatayanasana | thighR | twist | 114 | -65 to 75 |
| yoga-mudra | thighL | twist | 78 | -65 to 75 |
