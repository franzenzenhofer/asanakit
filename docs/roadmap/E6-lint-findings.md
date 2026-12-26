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

Where one cause explains many lines:

- Many folded poses fold in the hip alone, 148 to 172 degrees of 145, and keep the trunk straight.
- Twists take the whole turn in the lower back, 30 to 55 degrees of 10. None of them turns the thorax.
- Backbends take the whole arch in the lower back, 37 to 60 degrees of 30. None of them arches the thorax.

Findings that are true of the asana and stay:

- padmasana, thighL and thighR (E6-07). The figure is a Lotus, and its hips turn out 106 and 105 degrees. A search over all
  joints of the legs, the others inside their ranges and the hips on the floor, says what the rig needs: ankles level with the
  axis of the opposite thigh from 95 degrees on, 0.035 above it from 105 on. With 75 the feet do not get there.
  That fits the "approximately 115 degrees" of https://en.wikipedia.org/wiki/Lotus_position, a number that, according to
  https://www.yoganatomy.com/lotus-pose-anatomically-possible/, nobody has measured.
  The range stays at 75. The largest turn measured in 48 adults sitting cross-legged is 82
  (https://pmc.ncbi.nlm.nih.gov/articles/PMC8276444/), so no source supports more for every pose. Our inference: in a body the knee
  and the ankle give the rest. The knee of the rig does not give sideways, so all of it shows at the hip. The same is true
  of every pose with a leg in Lotus.
- agnistambhasana, thighL and thighR (E6-12, run b). Both thighs and both shins lie nearly level, one shin on the other, so the front of
  the thigh faces outward: 90 degrees of turn in this rig when all is level, whatever way the knees point. With 82 and 79 the upper
  knee stands 0.10 above the ankle below it and the two shins cross instead of lying on each other. As in Lotus, we infer that the
  knee and the ankle of a body give the rest.
- gomukhasana, thighL and thighR (E6-12, run b). The seat is on the floor between the feet, the knees are stacked and each shin goes out
  flat to the other side. With 75 at both hips the seat stays 0.055 above the floor, and one sees it. The same inference.
- matsyasana, thighL and thighR; ardha-baddha-padma-paschimottanasana, thighR; marichyasana-b and marichyasana-d, thighL (E6-10). The
  same leg in Lotus, turned out 98 to 108 degrees, for the reason given for padmasana.
- ardha-baddha-padmottanasana, thighR (E6-16). The same leg in Lotus, standing.
- garbha-pindasana and kukkutasana, thighL and thighR (E6-16). The same Lotus with the knees drawn up, turned out 81 to 95 degrees.
- baddha-padmasana, yoga-mudra, utpluthih, urdhva-padmasana and pindasana, thighL and thighR (E6-16). The Lotus of padmasana, bound, lifted or
  upside down, turned out 98 to 107 degrees. With less the feet lie behind the thighs and not on the front of them.
- janu-sirsasana-c, thighR (E6-16). The knee lies on the floor and the foot stands upright on its toes beside it, heel up. A search over
  the hip, the knee and the ankle, the seat on the floor, says what the rig needs: up to 100 degrees at the hip the heel stays 0.03 to
  0.05 above the floor and the foot lies on its side, from 109 on the heel is 0.07 to 0.08 up and the foot stands. AYD speaks of "a unique
  rotational demand on the tibia" (https://ayd.yoga/primary-series/janu-sirsasana-c):
  as in Lotus, we infer that the knee and the ankle of a body give the rest.

| Pose | Bone | Channel | Angle | Range |
|---|---|---|---|---|
| agnistambhasana | thighL | twist | 85 | -65 to 75 |
| agnistambhasana | thighR | twist | 91 | -65 to 75 |
| ardha-baddha-padma-paschimottanasana | thighR | twist | 106 | -65 to 75 |
| ardha-baddha-padmottanasana | thighR | twist | 105 | -65 to 75 |
| ardha-chandrasana | hipL | abduct | -80 | -20 to 20 |
| ardha-chandrasana | hipR | abduct | 80 | -20 to 20 |
| baddha-padmasana | thighL | twist | 106 | -65 to 75 |
| baddha-padmasana | thighR | twist | 100 | -65 to 75 |
| bakasana | thighL | flex | 165 | -50 to 145 |
| bakasana | thighR | flex | 165 | -50 to 145 |
| bhujangasana | spine | flex | -38 | -30 to 60 |
| dhanurasana | spine | flex | -37 | -30 to 60 |
| garbha-pindasana | thighL | twist | 95 | -65 to 75 |
| garbha-pindasana | thighR | twist | 82 | -65 to 75 |
| gomukhasana | thighL | twist | 81 | -65 to 75 |
| gomukhasana | thighR | twist | 83 | -65 to 75 |
| hanumanasana | thighL | flex | -90 | -50 to 145 |
| high-lunge | thighL | flex | -54 | -50 to 145 |
| janu-sirsasana-c | thighR | twist | 113 | -65 to 75 |
| kukkutasana | thighL | twist | 91 | -65 to 75 |
| kukkutasana | thighR | twist | 81 | -65 to 75 |
| marichyasana-b | thighL | twist | 98 | -65 to 75 |
| marichyasana-d | thighL | twist | 108 | -65 to 75 |
| matsyasana | thighL | twist | 108 | -65 to 75 |
| matsyasana | thighR | twist | 106 | -65 to 75 |
| padangusthasana | thighL | flex | 162 | -50 to 145 |
| padangusthasana | thighR | flex | 162 | -50 to 145 |
| padmasana | thighL | twist | 106 | -65 to 75 |
| padmasana | thighR | twist | 105 | -65 to 75 |
| pindasana | thighL | twist | 105 | -65 to 75 |
| pindasana | thighR | twist | 98 | -65 to 75 |
| setu-bandha-sarvangasana | spine | flex | -55 | -30 to 60 |
| urdhva-dhanurasana | thighL | flex | -65 | -50 to 145 |
| urdhva-dhanurasana | thighR | flex | -65 | -50 to 145 |
| urdhva-padmasana | thighL | twist | 106 | -65 to 75 |
| urdhva-padmasana | thighR | twist | 98 | -65 to 75 |
| utpluthih | thighL | twist | 106 | -65 to 75 |
| utpluthih | thighR | twist | 98 | -65 to 75 |
| uttana-shishosana | upperArmL | flex | 188 | -80 to 180 |
| uttana-shishosana | upperArmR | flex | 188 | -80 to 180 |
| utthan-pristhasana | thighR | flex | 180 | -50 to 145 |
| yoga-mudra | thighL | twist | 107 | -65 to 75 |
| yoga-mudra | thighR | twist | 99 | -65 to 75 |
