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

- The pelvis is back to front in halasana, salamba-sarvangasana and prasarita-padottanasana-a to -d. In the four prasarita poses lint
  sees it at the hip bones and collarbones, which are aimed the other way round.
- One or both thighs go behind the body where the asana folds them forward: thighR of marichyasana-a and marichyasana-b,
  both thighs of halasana, and thighR of supta-padangusthasana. Lint calls the last one an abduction of 180,
  because 120 of extension with that foot would be further from a body.
- Many folded poses fold in the hip alone, 148 to 172 degrees of 145, and keep the trunk straight.
- Twists take the whole turn in the lower back, 30 to 55 degrees of 10. None of them turns the thorax.
- Backbends take the whole arch in the lower back, 37 to 60 degrees of 30. None of them arches the thorax.
- The soles that are half a turn off are seen at the foot in supta-padangusthasana (L) and supta-matsyendrasana (R).
  In halasana only the hips are named: with them turned round, the feet are right.

Findings that are true of the asana and stay:

- padmasana, thighL and thighR (E6-07). The figure is a Lotus, and its hips turn out 106 and 105 degrees. A search over all
  joints of the legs, the others inside their ranges and the hips on the floor, says what the rig needs: ankles level with the
  axis of the opposite thigh from 95 degrees on, 0.035 above it from 105 on. With 75 the feet do not get there.
  That fits the "approximately 115 degrees" of https://en.wikipedia.org/wiki/Lotus_position, a number that, according to
  https://www.yoganatomy.com/lotus-pose-anatomically-possible/, nobody has measured.
  The range stays at 75. The largest turn measured in 48 adults sitting cross-legged is 82
  (https://pmc.ncbi.nlm.nih.gov/articles/PMC8276444/), so no source supports more for every pose. Our inference: in a body the knee
  and the ankle give the rest. The knee of the rig does not give sideways, so all of it shows at the hip. The same will be true
  of every pose with a leg in Lotus.

| Pose | Bone | Channel | Angle | Range |
|---|---|---|---|---|
| agnistambhasana | thighL | twist | 87 | -65 to 75 |
| agnistambhasana | footL | abduct | -80 | -30 to 20 |
| agnistambhasana | thighR | twist | 90 | -65 to 75 |
| agnistambhasana | footR | abduct | -111 | -30 to 20 |
| ardha-baddha-padma-paschimottanasana | thighL | flex | 150 | -50 to 145 |
| ardha-chandrasana | hipL | abduct | 80 | -20 to 20 |
| ardha-chandrasana | hipR | abduct | -80 | -20 to 20 |
| ardha-matsyendrasana | spine | twist | 40 | -10 to 10 |
| ardha-matsyendrasana | thighL | flex | 157 | -50 to 145 |
| ardha-matsyendrasana | footR | abduct | 157 | -30 to 20 |
| ardha-matsyendrasana | footR | twist | 26 | -35 to 15 |
| astavakrasana | spine | twist | -30 | -10 to 10 |
| astavakrasana | thighR | abduct | -52 | -30 to 90 |
| astavakrasana | thighR | twist | -85 | -65 to 75 |
| bakasana | thighL | flex | 165 | -50 to 145 |
| bakasana | thighR | flex | 165 | -50 to 145 |
| bharadvajasana | spine | twist | 35 | -10 to 10 |
| bharadvajasana | thighR | twist | -75 | -65 to 75 |
| bhujangasana | spine | flex | -38 | -30 to 60 |
| bitilasana | neck | flex | -87 | -85 to 70 |
| camatkarasana | spine | flex | -60 | -30 to 60 |
| dhanurasana | spine | flex | -37 | -30 to 60 |
| eka-pada-koundinyasana | thighL | flex | 190 | -50 to 145 |
| eka-pada-rajakapotasana | thighR | flex | -73 | -50 to 145 |
| gomukhasana | shinL | twist | -78 | -30 to 45 |
| gomukhasana | footL | twist | 38 | -35 to 15 |
| gomukhasana | footR | flex | 60 | -85 to 55 |
| gomukhasana | footR | abduct | -151 | -30 to 20 |
| gomukhasana | footR | twist | -41 | -35 to 15 |
| halasana | spine | twist | 180 | -10 to 10 |
| halasana | thighL | flex | -123 | -50 to 145 |
| halasana | thighR | flex | -123 | -50 to 145 |
| halasana | neck | flex | 90 | -85 to 70 |
| hanumanasana | thighR | flex | -90 | -50 to 145 |
| high-lunge | thighR | flex | -54 | -50 to 145 |
| kapotasana | spine | flex | -37 | -30 to 60 |
| kapotasana | thighL | flex | -70 | -50 to 145 |
| kapotasana | thighR | flex | -70 | -50 to 145 |
| karnapidasana | neck | flex | 120 | -85 to 70 |
| kurmasana | thighL | flex | 172 | -50 to 145 |
| kurmasana | thighR | flex | 172 | -50 to 145 |
| marichyasana-a | thighL | flex | 162 | -50 to 145 |
| marichyasana-a | thighR | flex | -120 | -50 to 145 |
| marichyasana-b | thighL | flex | 155 | -50 to 145 |
| marichyasana-b | thighL | twist | 76 | -65 to 75 |
| marichyasana-b | thighR | flex | -126 | -50 to 145 |
| marichyasana-c | thighR | flex | 168 | -50 to 145 |
| marichyasana-d | thighL | twist | 76 | -65 to 75 |
| marichyasana-d | thighR | flex | 166 | -50 to 145 |
| marjaryasana | spine | flex | -38 | -30 to 60 |
| marjaryasana | neck | flex | 88 | -85 to 70 |
| matsyasana | neck | flex | -120 | -85 to 70 |
| natarajasana | thighR | flex | -65 | -50 to 145 |
| padahastasana | handL | flex | -137 | -90 to 80 |
| padahastasana | thighL | flex | 168 | -50 to 145 |
| padahastasana | handR | flex | -137 | -90 to 80 |
| padahastasana | thighR | flex | 168 | -50 to 145 |
| padangusthasana | thighL | flex | 162 | -50 to 145 |
| padangusthasana | thighR | flex | 162 | -50 to 145 |
| padmasana | thighL | twist | 106 | -65 to 75 |
| padmasana | thighR | twist | 105 | -65 to 75 |
| parighasana | spine | abduct | 35 | -25 to 25 |
| parivrtta-janu-sirsasana | spine | abduct | 58 | -25 to 25 |
| parivrtta-janu-sirsasana | spine | twist | -50 | -10 to 10 |
| parivrtta-janu-sirsasana | forearmL | abduct | 9 | 0 to 0 |
| parivrtta-janu-sirsasana | forearmL | twist | 8 | -170 to 0 |
| parivrtta-janu-sirsasana | thighR | twist | -67 | -65 to 75 |
| parivrtta-parsvakonasana | spine | twist | 55 | -10 to 10 |
| parivrtta-trikonasana | spine | twist | 55 | -10 to 10 |
| parivrtta-utkatasana | spine | twist | 55 | -10 to 10 |
| parsva-bakasana | spine | twist | -55 | -10 to 10 |
| parsvottanasana | thighL | flex | 170 | -50 to 145 |
| prasarita-padottanasana-a | clavicleL | abduct | 180 | -15 to 30 |
| prasarita-padottanasana-a | hipL | abduct | 180 | -20 to 20 |
| prasarita-padottanasana-a | footL | flex | -91 | -85 to 55 |
| prasarita-padottanasana-a | footL | abduct | 52 | -30 to 20 |
| prasarita-padottanasana-a | footL | twist | -91 | -35 to 15 |
| prasarita-padottanasana-a | clavicleR | abduct | 180 | -15 to 30 |
| prasarita-padottanasana-a | hipR | abduct | 180 | -20 to 20 |
| prasarita-padottanasana-a | footR | flex | -91 | -85 to 55 |
| prasarita-padottanasana-a | footR | abduct | 52 | -30 to 20 |
| prasarita-padottanasana-a | footR | twist | -91 | -35 to 15 |
| prasarita-padottanasana-b | clavicleL | abduct | 180 | -15 to 30 |
| prasarita-padottanasana-b | hipL | abduct | 180 | -20 to 20 |
| prasarita-padottanasana-b | footL | flex | -91 | -85 to 55 |
| prasarita-padottanasana-b | footL | abduct | 52 | -30 to 20 |
| prasarita-padottanasana-b | footL | twist | -91 | -35 to 15 |
| prasarita-padottanasana-b | clavicleR | abduct | 180 | -15 to 30 |
| prasarita-padottanasana-b | hipR | abduct | 180 | -20 to 20 |
| prasarita-padottanasana-b | footR | flex | -91 | -85 to 55 |
| prasarita-padottanasana-b | footR | abduct | 52 | -30 to 20 |
| prasarita-padottanasana-b | footR | twist | -91 | -35 to 15 |
| prasarita-padottanasana-c | clavicleL | abduct | 180 | -15 to 30 |
| prasarita-padottanasana-c | hipL | abduct | 180 | -20 to 20 |
| prasarita-padottanasana-c | footL | flex | -91 | -85 to 55 |
| prasarita-padottanasana-c | footL | abduct | 52 | -30 to 20 |
| prasarita-padottanasana-c | footL | twist | -91 | -35 to 15 |
| prasarita-padottanasana-c | clavicleR | abduct | 180 | -15 to 30 |
| prasarita-padottanasana-c | hipR | abduct | 180 | -20 to 20 |
| prasarita-padottanasana-c | footR | flex | -91 | -85 to 55 |
| prasarita-padottanasana-c | footR | abduct | 52 | -30 to 20 |
| prasarita-padottanasana-c | footR | twist | -91 | -35 to 15 |
| prasarita-padottanasana-d | clavicleL | abduct | 180 | -15 to 30 |
| prasarita-padottanasana-d | forearmL | abduct | 5 | 0 to 0 |
| prasarita-padottanasana-d | forearmL | twist | 6 | -170 to 0 |
| prasarita-padottanasana-d | handL | twist | -22 | -20 to 20 |
| prasarita-padottanasana-d | hipL | abduct | 180 | -20 to 20 |
| prasarita-padottanasana-d | footL | flex | -91 | -85 to 55 |
| prasarita-padottanasana-d | footL | abduct | 52 | -30 to 20 |
| prasarita-padottanasana-d | footL | twist | -91 | -35 to 15 |
| prasarita-padottanasana-d | clavicleR | abduct | 180 | -15 to 30 |
| prasarita-padottanasana-d | forearmR | abduct | 5 | 0 to 0 |
| prasarita-padottanasana-d | forearmR | twist | 6 | -170 to 0 |
| prasarita-padottanasana-d | handR | twist | -22 | -20 to 20 |
| prasarita-padottanasana-d | hipR | abduct | 180 | -20 to 20 |
| prasarita-padottanasana-d | footR | flex | -91 | -85 to 55 |
| prasarita-padottanasana-d | footR | abduct | 52 | -30 to 20 |
| prasarita-padottanasana-d | footR | twist | -91 | -35 to 15 |
| salamba-sarvangasana | spine | twist | 180 | -10 to 10 |
| salamba-sarvangasana | upperArmL | flex | -90 | -80 to 180 |
| salamba-sarvangasana | upperArmR | flex | -90 | -80 to 180 |
| salamba-sarvangasana | neck | flex | 90 | -85 to 70 |
| setu-bandha-sarvangasana | spine | flex | -55 | -30 to 60 |
| setu-bandhasana | spine | flex | -45 | -30 to 60 |
| setu-bandhasana | upperArmL | flex | -128 | -80 to 180 |
| setu-bandhasana | upperArmR | flex | -128 | -80 to 180 |
| sukhasana | shinL | twist | 110 | -30 to 45 |
| sukhasana | footL | abduct | 33 | -30 to 20 |
| sukhasana | shinR | twist | 110 | -30 to 45 |
| sukhasana | footR | abduct | 33 | -30 to 20 |
| supta-baddha-konasana | thighL | twist | 78 | -65 to 75 |
| supta-baddha-konasana | thighR | twist | 78 | -65 to 75 |
| supta-matsyendrasana | thighL | abduct | -83 | -30 to 90 |
| supta-matsyendrasana | footL | abduct | -50 | -30 to 20 |
| supta-matsyendrasana | footL | twist | 82 | -35 to 15 |
| supta-matsyendrasana | footR | abduct | -48 | -30 to 20 |
| supta-padangusthasana | shinL | twist | 73 | -30 to 45 |
| supta-padangusthasana | footL | abduct | 29 | -30 to 20 |
| supta-padangusthasana | thighR | abduct | 180 | -30 to 90 |
| supta-virasana | thighL | twist | -93 | -65 to 75 |
| supta-virasana | thighR | twist | -93 | -65 to 75 |
| tittibhasana | thighL | flex | 171 | -50 to 145 |
| tittibhasana | thighR | flex | 171 | -50 to 145 |
| triang-mukha-eka-pada-paschimottanasana | thighL | flex | 148 | -50 to 145 |
| triang-mukha-eka-pada-paschimottanasana | thighR | twist | -80 | -65 to 75 |
| urdhva-dhanurasana | thighL | flex | -65 | -50 to 145 |
| urdhva-dhanurasana | thighR | flex | -65 | -50 to 145 |
| urdhva-prasarita-eka-padasana | spine | flex | 115 | -30 to 60 |
| urdhva-prasarita-eka-padasana | thighR | flex | -95 | -50 to 145 |
| uttana-shishosana | upperArmL | flex | 188 | -80 to 180 |
| uttana-shishosana | upperArmR | flex | 188 | -80 to 180 |
| uttanasana | thighL | flex | 160 | -50 to 145 |
| uttanasana | thighR | flex | 160 | -50 to 145 |
| utthan-pristhasana | thighL | flex | 180 | -50 to 145 |
| utthita-hasta-padangusthasana-b | thighL | abduct | 108 | -30 to 90 |
| utthita-parsvakonasana | hipL | abduct | 60 | -20 to 20 |
| utthita-parsvakonasana | hipR | abduct | -60 | -20 to 20 |
| utthita-trikonasana | hipL | abduct | 65 | -20 to 20 |
| utthita-trikonasana | hipR | abduct | -65 | -20 to 20 |
| vasisthasana | footL | flex | 66 | -85 to 55 |
| vasisthasana | upperArmR | flex | -119 | -80 to 180 |
| vasisthasana | footR | flex | 66 | -85 to 55 |
| vasisthasana | neck | flex | -86 | -85 to 70 |
| virasana | thighL | twist | -78 | -65 to 75 |
| virasana | thighR | twist | -78 | -65 to 75 |
