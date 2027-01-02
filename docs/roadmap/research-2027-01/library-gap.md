# Library gap: which asanas and which series asanakit must add

Checked 2027-01-01 against the 154 bundled asanas. The same rows stand in `library-gap.json`; there the asanas to make come first, in the order of part 3.

## Result

| Status | `status` in the JSON | Light on Yoga | Only needed by a series | Total |
|---|---|---|---|---|
| have it | `have` | 75 | 0 | 75 |
| have it under another name | `have-other-name` | 15 | 0 | 15 |
| have a near variation | `near-variation` | 20 | 13 | 33 |
| missing | `missing` | 90 | 6 | 96 |
| **Total** | | **200** | **19** | **219** |

To make: 129 (33 near variations, 96 missing). 43 look easy, 86 hard, 0 need props. 43 of them are needed by a series, 5 by more than one. 64 bundled asanas are in no row of the book: they are modern postures, stages or forms of other schools.

How to read it:

- **Near variation** means: a bundled figure has the same posture with other arms, another stage or a small change, so the new file may be written as a variation if the three conditions in docs/library/README.md hold. Otherwise it is a file of its own.
- **Difficulty** is a judgement from the description, nothing was drawn. Hard means tight contact, a bind, a leg behind the head, lotus under load or a deep backbend, where the 21-bone body may not reach. Fingers are not bones, so sanmukhi-mudra can only be hinted at. No posture needs a prop for its shape.
- **Ids, families and English names are proposals** by the rules of docs/library/README.md. "Form" is in our own words.

## Sources for the asana list

- A: [index by S. Smader](https://yogaman101.com/loyi3.htm), 202 numbered entries with page, plate and a few words. 201 and 202 are breathing locks (Uddiyana Bandha, Nauli), no asanas, and are left out.
- B: [index by S. Barber](https://docs.google.com/spreadsheets/d/e/2PACX-1vSAM6Wu_-FRfZKpiZtgM1qMR40VhJMmUhKcS6MtCO7h7O1Y0_jrh9PiCnBjSitdQq8p-TkuMb-WfsyN/pubhtml), the same numbers 1 to 200. A script compared them: every page agrees and every main plate of A lies inside the plate range of B. B alone has 172a, Urdhva Dhanurasana II (p. 359, plates 483 to 487); it gets no row, because it looks like the same wheel entered from standing. That reading is not confirmed.
- The book itself was not opened. Nothing is taken from its text, photos or course tables.
- "Second source" below is a Wikipedia page that names the posture, or the [AYCT photo chart](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) (photo seen). "None" means the form rests on index A alone: find a second picture before drawing.

## Part 1a: to make

Number = entry in the book; `-` = not in the book's index.

| No. | Proposed id | Name | Status | Nearest we have | Family | Difficulty | Form | Needed by | Source | Second source |
|---|---|---|---|---|---|---|---|---|---|---|
| 14 | `prasarita-padottanasana-ii` | Wide-Legged Forward Fold II (Prasārita Pādottānāsana II) | near variation | `prasarita-padottanasana-b` | forward-fold | easy | The fold of B with the palms joined behind the back instead of hands on the waist | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 24 | `vatayanasana` | Horse Pose (Vātāyanāsana) | missing | - | standing | hard | One foot in half lotus with that knee on the floor beside the other foot, arms wound as in garudasana | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Vatayanasana) | index A, AYCT photo |
| 26 | `makarasana-in-salabhasana` | Locust with Hands behind the Head (Makarāsana in Śalabhāsana) | near variation | `salabhasana` | backbend | easy | The locust with the hands clasped behind the head | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 28 | `parsva-dhanurasana` | Side Bow (Pārśva Dhanurāsana) | missing | - | backbend | easy | The bow lying on its side | ashtanga-intermediate, backbends | [page](https://en.wikipedia.org/wiki/Dhanurasana) | index A, AYCT photo |
| 30 | `nakrasana` | Crocodile Hop (Nakrāsana) | near variation | `chaturanga-dandasana` | arm-support | easy | Chaturanga that hops; the held moment is chaturanga just off the floor | ashtanga-intermediate | [index A](https://yogaman101.com/loyi3.htm) | AYCT photo |
| 42 | `paryankasana` | Couch Pose (Paryaṅkāsana) | near variation | `supta-virasana` | backbend | easy | Supta virasana arched to the crown of the head, forearms folded over the head | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 43 | `bhekasana` | Frog Pose (Bhekāsana) | missing | - | backbend | easy | Prone, knees bent, the hands press the feet down beside the hips, chest lifted | ashtanga-intermediate, backbends | [page](https://en.wikipedia.org/wiki/Bhekasana) | index A, AYCT photo |
| 46 | `sanmukhi-mudra` | Six-Gates Seal (Ṣaṇmukhī Mudrā) | missing | - | seated | hard | Lotus seat, elbows level, the fingers close ears, eyes, nose and lips | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 47 | `parvatasana` | Seated Mountain Pose (Parvatāsana) | missing | - | seated | easy | Lotus seat, straight arms overhead, fingers interlaced, palms up | seated-general | [index A](https://yogaman101.com/loyi3.htm) | none |
| 49 | `simhasana` | Lion Pose (Siṁhāsana I) | missing | - | seated | easy | Ankles crossed under the seat, palms on the knees, arms straight | - | [page](https://en.wikipedia.org/wiki/Simhasana) | index A |
| 50 | `simhasana-ii` | Lion Pose II (Siṁhāsana II) | missing | - | backbend | hard | Lotus, the front of the thighs on the floor, trunk lifted on straight arms | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 54 | `goraksasana` | Cowherd Pose (Gorakṣāsana) | missing | - | seated | easy | Lotus, upright balance on the knees, palms joined | - | [page](https://en.wikipedia.org/wiki/Gorakshasana) | index A |
| 57 | `supta-vajrasana` | Reclining Thunderbolt Pose (Supta Vajrāsana) | missing | - | backbend | hard | Bound lotus arched back until the crown is on the floor | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Vajrasana_%28yoga%29) | index A, AYCT photo |
| 58 | `maha-mudra` | Great Seal (Mahā Mudrā) | missing | - | seated | easy | Legs as janu-sirsasana-a, both hands hold the foot, arms straight, spine long, chin down | seated-general | [page](https://en.wikipedia.org/wiki/Mahamudra_%28Hatha_Yoga%29) | index A |
| 68 | `parivrtta-paschimottanasana` | Revolved Seated Forward Fold (Parivṛtta Paścimottānāsana) | missing | - | twist | hard | Seated fold with crossed hands on the feet, the trunk turned up between the arms | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 71 | `urdhva-mukha-paschimottanasana-ii` | Upward-Facing Seated Forward Fold II (Ūrdhva Mukha Paścimottānāsana II) | near variation | `urdhva-mukha-paschimottanasana` | forward-fold | easy | The same fold lying on the back, legs over the head, pelvis near the floor | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 73 | `akarna-dhanurasana` | Archer Pose (Ākarṇa Dhanurāsana) | missing | - | seated | hard | One leg straight, both big toes held, the other foot drawn to the ear | - | [page](https://en.wikipedia.org/wiki/Akarna_Dhanurasana) | index A |
| 77 | `salamba-sirsasana-iii` | Supported Headstand III (Sālamba Śīrṣāsana III) | near variation | `salamba-sirsasana-ii` | inversion | easy | Palm headstand with the fingers pointing away and the forearms close together | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 78 | `baddha-hasta-sirsasana-b` | Bound-Hand Headstand (Baddha Hasta Śīrṣāsana B) | near variation | `sirsasana` | inversion | easy | Headstand on folded forearms in front of the face | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Sirsasana) | index A, AYCT photo |
| 79 | `mukta-hasta-sirsasana-b` | Free-Hand Headstand (Mukta Hasta Śīrṣāsana B) | near variation | `salamba-sirsasana-ii` | inversion | easy | Headstand with straight arms on the floor in front of the face | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Sirsasana) | index A, AYCT photo |
| 80 | `parsva-sirsasana` | Side Headstand (Pārśva Śīrṣāsana) | missing | - | inversion | easy | Headstand with the trunk and joined legs turned to one side | inversions | [page](https://en.wikipedia.org/wiki/Sirsasana) | index A |
| 81 | `parivrttaikapada-sirsasana` | Revolved Split-Leg Headstand (Parivṛttaikapāda Śīrṣāsana) | missing | - | inversion | hard | Headstand, legs split front and back, then turned to the side | inversions | [page](https://en.wikipedia.org/wiki/Sirsasana) | index A |
| 82 | `eka-pada-salamba-sirsasana` | One-Legged Headstand (Eka Pāda Śīrṣāsana, in headstand) | missing | - | inversion | easy | Headstand, one leg up, the other straight down to the floor in front | inversions | [index A](https://yogaman101.com/loyi3.htm) | none |
| 83 | `parsvaika-pada-sirsasana` | Side One-Legged Headstand (Pārśvaika Pāda Śīrṣāsana) | missing | - | inversion | easy | Headstand, one leg up, the other straight down to the side | inversions | [page](https://en.wikipedia.org/wiki/Sirsasana) | index A |
| 84 | `urdhva-padmasana-in-sirsasana` | Lotus in Headstand (Ūrdhva Padmāsana in Śīrṣāsana) | missing | - | inversion | easy | Headstand with the legs in lotus, knees up | - | [page](https://en.wikipedia.org/wiki/Sirsasana) | index A |
| 85 | `parsva-urdhva-padmasana-in-sirsasana` | Side Lotus in Headstand (Pārśva Ūrdhva Padmāsana in Śīrṣāsana) | missing | - | inversion | hard | Lotus headstand turned to one side | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 86 | `pindasana-in-sirsasana` | Embryo in Headstand (Piṇḍāsana in Śīrṣāsana) | missing | - | inversion | hard | Lotus headstand folded until the shins meet the upper arms | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 88 | `salamba-sarvangasana-ii` | Supported Shoulderstand II (Sālamba Sarvāṅgāsana II) | near variation | `salamba-sarvangasana` | inversion | easy | Shoulderstand with straight arms on the floor behind the back, fingers interlaced | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 89 | `niralamba-sarvangasana-i` | Unsupported Shoulderstand I (Nirālamba Sarvāṅgāsana I) | near variation | `salamba-sarvangasana` | inversion | easy | Shoulderstand with straight arms on the floor beyond the head | - | [page](https://en.wikipedia.org/wiki/Sarvangasana) | index A |
| 90 | `niralamba-sarvangasana-ii` | Unsupported Shoulderstand II (Nirālamba Sarvāṅgāsana II) | near variation | `salamba-sarvangasana` | inversion | easy | Shoulderstand with the arms along the body, hands near the knees | - | [page](https://en.wikipedia.org/wiki/Sarvangasana) | index A |
| 94 | `parsva-halasana` | Side Plough (Pārśva Halāsana) | missing | - | inversion | hard | Plough with both legs walked round to one side, hands at the back | inversions | [page](https://en.wikipedia.org/wiki/Sarvangasana) | index A |
| 95 | `eka-pada-sarvangasana` | One-Legged Shoulderstand (Eka Pāda Sarvāṅgāsana) | missing | - | inversion | easy | Shoulderstand, one leg up, the other straight to the floor beyond the head | inversions | [index A](https://yogaman101.com/loyi3.htm) | none |
| 96 | `parsvaika-pada-sarvangasana` | Side One-Legged Shoulderstand (Pārśvaika Pāda Sarvāṅgāsana) | missing | - | inversion | easy | Shoulderstand, one leg up, the other straight to the floor at the side | inversions | [index A](https://yogaman101.com/loyi3.htm) | none |
| 97 | `parsva-sarvangasana` | Side Shoulderstand (Pārśva Sarvāṅgāsana) | missing | - | inversion | hard | Shoulderstand with the pelvis on one hand and both legs lowered slantwise | - | [page](https://en.wikipedia.org/wiki/Sarvangasana) | index A |
| 98 | `uttana-mayurasana` | Bridge from Shoulderstand (Uttāna Mayūrāsana) | near variation | `setu-bandha-sarvangasana` | inversion | easy | The bridge with the hands under the back, entered from the shoulderstand | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 99 | `eka-pada-setu-bandha-sarvangasana` | One-Legged Bridge (Eka Pāda Setu Bandha Sarvāṅgāsana) | missing | - | inversion | easy | The bridge with one leg lifted straight up | - | [page](https://en.wikipedia.org/wiki/Setu_Bandha_Sarvangasana) | index A |
| 101 | `parsva-urdhva-padmasana-in-sarvangasana` | Side Lotus in Shoulderstand (Pārśva Ūrdhva Padmāsana in Sarvāṅgāsana) | missing | - | inversion | hard | Lotus shoulderstand turned and lowered to one side over one hand | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 102 | `uttana-padma-mayurasana` | Lotus Bridge (Uttāna Padma Mayūrāsana) | missing | - | inversion | hard | The bridge with the legs in lotus, knees toward the floor | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 104 | `parsva-pindasana` | Side Embryo in Shoulderstand (Pārśva Piṇḍāsana in Sarvāṅgāsana) | missing | - | inversion | hard | Pindasana with the folded legs lowered beside one ear | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 107 | `chakrasana` | Backward Roll (Cakrāsana) | missing | - | transition | hard | From the plough over the head to downward dog; a movement, one moment of it can be drawn | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 113 | `bharadvajasana-ii` | Bharadvaja's Twist II (Bharadvājāsana II) | missing | - | twist | hard | One leg folded back, the other in half lotus, trunk turned, the hand behind the back holds the lotus foot | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Bharadvajasana) | index A, AYCT photo |
| 116 | `ardha-matsyendrasana-i` | Half Lord of the Fishes I (Ardha Matsyendrāsana I) | near variation | `ardha-matsyendrasana` | twist | hard | As ours, but seated on the foot, with the arm round the upright knee and the hands clasped behind | - | [page](https://en.wikipedia.org/wiki/Matsyendrasana) | index A |
| 117 | `malasana-i` | Garland Pose I (Mālāsana I) | near variation | `malasana` | forward-fold | hard | Squat folded forward, arms wrapped round the legs, hands clasped behind the back | - | [page](https://en.wikipedia.org/wiki/Malasana) | index A |
| 118 | `malasana-ii` | Garland Pose II (Mālāsana II) | near variation | `malasana` | forward-fold | easy | Squat folded forward, hands hold the ankles, forehead to the floor | - | [page](https://en.wikipedia.org/wiki/Malasana) | index A |
| 119 | `pasasana` | Noose Pose (Pāśāsana) | missing | - | twist | hard | Squat on both feet, trunk turned, arms round the legs, hands clasped behind the back | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Pasasana) | index A, AYCT photo |
| 120 | `ardha-matsyendrasana-ii` | Half Lord of the Fishes II (Ardha Matsyendrāsana II) | missing | - | twist | hard | One leg straight, the other in half lotus, trunk turned, each hand on the opposite foot | - | [page](https://en.wikipedia.org/wiki/Matsyendrasana) | index A |
| 121 | `ardha-matsyendrasana-iii` | Half Lord of the Fishes III (Ardha Matsyendrāsana III) | missing | - | twist | hard | One foot in half lotus, the other outside that knee, its foot held by the opposite hand | - | [page](https://en.wikipedia.org/wiki/Matsyendrasana) | index A |
| 122 | `paripurna-matsyendrasana` | Lord of the Fishes (Paripūrṇa Matsyendrāsana) | missing | - | twist | hard | As III, with the hand behind the back gripping the ankle of the lotus leg | - | [page](https://en.wikipedia.org/wiki/Matsyendrasana) | index A |
| 124 | `eka-hasta-bhujasana` | Elephant's Trunk Pose (Eka Hasta Bhujāsana) | missing | - | arm-balance | hard | Seat lifted on both hands, one leg over the upper arm, the other straight in front | - | [page](https://en.wikipedia.org/wiki/Tittibhasana) | index A |
| 125 | `dwi-hasta-bhujasana` | Two-Hand Arm Balance (Dvi Hasta Bhujāsana) | near variation | `bhujapidasana` | arm-balance | easy | Both bent legs over the upper arms, feet apart, arms straight | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 127 | `mayurasana` | Peacock Pose (Mayūrāsana) | missing | - | arm-balance | hard | Straight level body on the hands, elbows in the belly, fingers toward the feet | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Mayurasana) | index A, AYCT photo |
| 128 | `padma-mayurasana` | Lotus Peacock Pose (Padma Mayūrāsana) | missing | - | arm-balance | hard | The peacock with the legs in lotus | - | [page](https://en.wikipedia.org/wiki/Mayurasana) | index A |
| 129 | `hamsasana` | Swan Pose (Haṁsāsana) | missing | - | arm-balance | hard | The peacock with the fingers toward the head | - | [page](https://en.wikipedia.org/wiki/Mayurasana) | index A |
| 131 | `sayanasana` | Repose Pose (Śayanāsana) | missing | - | arm-balance | hard | Forearm stand on the elbows alone, chin in the palms | - | [page](https://en.wikipedia.org/wiki/Scorpion_pose) | index A |
| 135 | `eka-pada-sirsasana` | Foot-Behind-the-Head Pose (Eka Pāda Śīrṣāsana) | missing | - | seated | hard | Seated upright, one ankle behind the neck, the other leg straight, palms joined | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Durvasasana) | index A |
| 136 | `eka-pada-sirsasana-b` | Foot-Behind-the-Head Pose B (Eka Pāda Śīrṣāsana B) | missing | - | forward-fold | hard | One ankle behind the neck, folded over the straight leg. Light on Yoga calls it Skandasana, a name our side lunge has | ashtanga-intermediate | [index A](https://yogaman101.com/loyi3.htm) | AYCT photo |
| 137 | `buddhasana` | Awakened One Pose (Buddhāsana) | missing | - | seated | hard | One leg across the upper back, that arm round it, hands joined behind, seated upright | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 138 | `kapilasana` | Sage Kapila's Pose (Kapilāsana) | missing | - | forward-fold | hard | Buddhasana folded over the straight leg | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 139 | `bhairavasana` | Formidable Pose (Bhairavāsana) | missing | - | supine | hard | On the back, one ankle behind the neck, palms joined | - | [page](https://en.wikipedia.org/wiki/Bhairavasana) | index A |
| 140 | `kala-bhairavasana` | Destroyer of Time Pose (Kāla Bhairavāsana) | missing | - | arm-balance | hard | One ankle behind the neck, side balance on one arm and the straight leg | - | [page](https://en.wikipedia.org/wiki/Durvasasana) | index A |
| 141 | `chakorasana` | Partridge Pose (Cakorāsana) | missing | - | arm-balance | hard | One ankle behind the neck, balance on both hands, the other leg straight up | - | [page](https://en.wikipedia.org/wiki/Durvasasana) | index A |
| 142 | `durvasasana` | Durvasa's Pose (Durvāsāsana) | missing | - | standing | hard | Standing on one straight leg, the other ankle behind the neck, palms joined | - | [page](https://en.wikipedia.org/wiki/Durvasasana) | index A |
| 143 | `ruchikasana` | Sage Ruchika's Pose (Ṛcīkāsana) | missing | - | forward-fold | hard | Durvasasana folded forward, hands on the floor | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 144 | `viranchyasana-i` | Brahma's Pose I (Virañcyāsana I) | missing | - | seated | hard | One leg in half lotus, the other ankle behind the neck, hands clasped behind the back | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 145 | `viranchyasana-ii` | Brahma's Pose II (Virañcyāsana II) | missing | - | seated | hard | As I, with the lower leg folded back as in virasana | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 146 | `yoganidrasana` | Yogic Sleep Pose (Yoganidrāsana) | missing | - | supine | hard | On the back, both ankles crossed behind the head, hands clasped behind the back | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Yoganidrasana) | index A, AYCT photo |
| 147 | `dwi-pada-sirsasana` | Both Feet Behind the Head (Dvi Pāda Śīrṣāsana) | missing | - | seated | hard | Seated balance, both ankles crossed behind the neck, palms joined | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Yoganidrasana) | index A, AYCT photo |
| 149 | `vasisthasana-b` | Side Plank, Leg Raised (Vasiṣṭhāsana, leg raised) | near variation | `vasisthasana` | arm-balance | hard | The side plank with the top leg straight up, its big toe held | - | [page](https://en.wikipedia.org/wiki/Utthita_Vasisthasana) | index A |
| 150 | `kasyapasana` | Sage Kasyapa's Pose (Kaśyapāsana) | missing | - | arm-balance | hard | Side plank, upper leg in half lotus, its foot held by the hand from behind | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 151 | `visvamitrasana` | Sage Visvamitra's Pose (Viśvāmitrāsana) | missing | - | arm-balance | hard | One hand and the other foot on the floor, the front leg straight over the supporting arm | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 154 | `urdhva-kukkutasana` | Upward Rooster Pose (Ūrdhva Kukkuṭāsana) | missing | - | arm-balance | hard | Crow with the legs in lotus | - | [page](https://en.wikipedia.org/wiki/Kukkutasana) | index A |
| 155 | `parsva-kukkutasana` | Side Rooster Pose (Pārśva Kukkuṭāsana) | missing | - | arm-balance | hard | Twisted crow with the legs in lotus over one arm | - | [page](https://en.wikipedia.org/wiki/Kukkutasana) | index A |
| 156 | `galavasana` | Sage Galava's Pose (Gālavāsana) | missing | - | arm-balance | hard | Lotus legs resting on the back of one upper arm, trunk less turned than in parsva-kukkutasana | - | [page](https://en.wikipedia.org/wiki/Galavasana) | index A |
| 157 | `eka-pada-galavasana` | Flying Pigeon (Eka Pāda Gālavāsana) | missing | - | arm-balance | hard | One shin across the upper arms, the other leg straight back | - | [page](https://en.wikipedia.org/wiki/Galavasana) | index A |
| 158 | `dwi-pada-koundinyasana` | Two-Legged Sage Koundinya's Pose (Dvi Pāda Kauṇḍinyāsana) | missing | - | arm-balance | hard | Both straight legs to the side, resting on one upper arm | - | [page](https://en.wikipedia.org/wiki/Kaundinyasana) | index A |
| 161 | `eka-pada-bakasana-i` | One-Legged Crane I (Eka Pāda Bakāsana I) | missing | - | arm-balance | hard | Crow with one leg straight back | - | [page](https://en.wikipedia.org/wiki/Bakasana) | index A |
| 162 | `eka-pada-bakasana-ii` | One-Legged Crane II (Eka Pāda Bakāsana II) | missing | - | arm-balance | hard | Crow with one leg straight in front | - | [page](https://en.wikipedia.org/wiki/Bakasana) | index A |
| 163 | `yogadandasana` | Yogi's Staff Pose (Yogadaṇḍāsana) | missing | - | twist | hard | Seated, one leg folded back, the other foot drawn up under the armpit like a crutch | - | [page](https://en.wikipedia.org/wiki/Yogadandasana) | index A |
| 164 | `supta-bhekasana` | Reclining Frog Pose (Supta Bhekāsana) | missing | - | backbend | hard | Supta virasana arched to the crown, hands under the feet, hips lifted | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 165 | `mulabandhasana` | Root Lock Pose (Mūlabandhāsana) | missing | - | seated | hard | Soles together, heels turned forward, seated on the feet | - | [page](https://en.wikipedia.org/wiki/Mulabandhasana) | index A |
| 166 | `vamadevasana-i` | Sage Vamadeva's Pose I (Vāmadevāsana I) | missing | - | seated | hard | One leg as in mulabandhasana, the other in half lotus | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 167 | `vamadevasana-ii` | Sage Vamadeva's Pose II (Vāmadevāsana II) | missing | - | seated | hard | One leg folded back, the other in half lotus, the soles pressed together by the hands | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 168 | `kandasana` | Root Bulb Pose (Kandāsana) | missing | - | seated | hard | Both soles turned up against the belly | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 170 | `samakonasana` | Straight Angle Pose (Samakoṇāsana) | missing | - | seated | easy | Side split with both legs in one line, palms joined | - | [page](https://en.wikipedia.org/wiki/Samakonasana) | index A |
| 171 | `supta-trivikramasana` | Reclining Splits (Supta Trivikramāsana) | missing | - | supine | easy | On the back, one leg straight on the floor, the other drawn straight to the floor beside the head | - | [page](https://en.wikipedia.org/wiki/Durvasasana) | index A |
| 173 | `viparita-chakrasana` | Reverse Wheel (Viparīta Cakrāsana in Ūrdhva Dhanurāsana) | near variation | `urdhva-dhanurasana` | backbend | hard | Not one posture: wheel, handstand and standing fold in turn. A sheet of three asanas we have; no figure needed | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 174 | `eka-pada-urdhva-dhanurasana` | One-Legged Upward Bow (Eka Pāda Ūrdhva Dhanurāsana) | missing | - | backbend | easy | The upward bow with one leg lifted straight | - | [page](https://en.wikipedia.org/wiki/Urdhva_Dhanurasana) | index A |
| 176 | `laghu-vajrasana` | Little Thunderbolt Pose (Laghu Vajrāsana) | missing | - | backbend | easy | Kneeling backbend to the crown, straight arms to the legs, hips off the heels | ashtanga-intermediate | [page](https://en.wikipedia.org/wiki/Vajrasana_%28yoga%29) | index A, AYCT photo |
| 178 | `eka-pada-viparita-dandasana-i` | One-Legged Inverted Staff Pose I (Eka Pāda Viparīta Daṇḍāsana I) | missing | - | backbend | easy | The inverted staff with one leg straight up | - | [page](https://en.wikipedia.org/wiki/Viparita_Dandasana) | index A |
| 179 | `eka-pada-viparita-dandasana-ii` | One-Legged Inverted Staff Pose II (Eka Pāda Viparīta Daṇḍāsana II) | missing | - | backbend | hard | As I, with the standing foot near the head and its ankle held | - | [page](https://en.wikipedia.org/wiki/Viparita_Dandasana) | index A |
| 180 | `chakra-bandhasana` | Bound Wheel (Cakra Bandhāsana) | missing | - | backbend | hard | Forearm wheel with the hands holding the ankles | - | [page](https://en.wikipedia.org/wiki/Viparita_Dandasana) | index A |
| 181 | `mandalasana` | Circle Pose (Maṇḍalāsana) | missing | - | backbend | hard | The feet walk round the head; a movement, one moment of it can be drawn | - | [page](https://en.wikipedia.org/wiki/Mandalasana) | index A |
| 182 | `vrschikasana` | Scorpion Pose (Vṛścikāsana I) | missing | - | inversion | hard | Forearm stand, back arched, soles on the head | - | [page](https://en.wikipedia.org/wiki/Scorpion_pose) | index A |
| 183 | `vrschikasana-ii` | Handstand Scorpion Pose (Vṛścikāsana II) | missing | - | inversion | hard | The scorpion from the handstand | - | [page](https://en.wikipedia.org/wiki/Scorpion_pose) | index A |
| 184 | `eka-pada-rajakapotasana-i` | One-Legged King Pigeon I, Full (Eka Pāda Rājakapotāsana I) | near variation | `eka-pada-rajakapotasana` | backbend | hard | The full pigeon: back knee bent, both hands draw that foot to the head | - | [page](https://en.wikipedia.org/wiki/Eka_Pada_Rajakapotasana) | index A |
| 185 | `valakhilyasana` | Heavenly Spirits Pose (Vālakhilyāsana) | missing | - | backbend | hard | From the full pigeon the lifted leg straightens, its ankle still held | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 186 | `eka-pada-rajakapotasana-ii` | One-Legged King Pigeon II (Eka Pāda Rājakapotāsana II) | missing | - | backbend | hard | As I, front foot flat on the floor, hips lifted | - | [page](https://en.wikipedia.org/wiki/Eka_Pada_Rajakapotasana) | index A |
| 187 | `eka-pada-rajakapotasana-iii` | One-Legged King Pigeon III (Eka Pāda Rājakapotāsana III) | missing | - | backbend | hard | As I, front leg folded back as in virasana | - | [page](https://en.wikipedia.org/wiki/Eka_Pada_Rajakapotasana) | index A |
| 188 | `eka-pada-rajakapotasana-iv` | One-Legged King Pigeon IV (Eka Pāda Rājakapotāsana IV) | missing | - | backbend | hard | As I, front leg straight, as in the splits | - | [page](https://en.wikipedia.org/wiki/Eka_Pada_Rajakapotasana) | index A |
| 189 | `bhujangasana-ii` | Cobra II (Bhujaṅgāsana II) | missing | - | backbend | hard | Cobra with knees bent, hands hold the knees, head to the feet | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 190 | `rajakapotasana` | King Pigeon, Both Legs (Rājakapotāsana) | missing | - | backbend | hard | Prone backbend with the feet on the head, reached from bhujangasana-ii | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 191 | `padangustha-dhanurasana` | Big Toe Bow (Pādāṅguṣṭha Dhanurāsana) | missing | - | backbend | hard | The bow with the toes held over the shoulders, arms overhead | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 192 | `gherandasana-i` | Sage Gheranda's Pose I (Gheraṇḍāsana I) | missing | - | backbend | hard | One side as bhekasana, the other as padangustha-dhanurasana | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 193 | `gherandasana-ii` | Sage Gheranda's Pose II (Gheraṇḍāsana II) | missing | - | backbend | hard | One foot held overhead by the opposite arm, the other leg as bhekasana round it | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 194 | `kapinjalasana` | Chataka Partridge Pose (Kapiñjalāsana) | missing | - | backbend | hard | Side plank with the upper leg and arm in the big toe bow | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 195 | `sirsa-padasana` | Head-to-Foot Pose (Śīrṣa Pādāsana) | missing | - | inversion | hard | Headstand arched until the soles meet the back of the head | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 196 | `ganda-bherundasana` | Formidable Face Pose (Gaṇḍa Bheruṇḍāsana) | missing | - | backbend | hard | Chin and chest on the floor, feet over the head, soles beside the face | - | [page](https://en.wikipedia.org/wiki/Ganda_Bherundasana) | index A |
| 197 | `viparita-salabhasana` | Inverted Locust (Viparīta Śalabhāsana) | missing | - | backbend | hard | Chin and chest on the floor, straight legs far over the head | - | [index A](https://yogaman101.com/loyi3.htm) | none |
| 198 | `tiriang-mukhottanasana` | Standing Backbend, Ankles Held (Tiryaṅ Mukhottānāsana) | missing | - | backbend | hard | Standing backbend down to the ankles, hands hold them | - | [index A](https://yogaman101.com/loyi3.htm) | AYCT photo |
| 199 | `natarajasana-b` | Dancer Pose, Full (Naṭarājāsana, full) | near variation | `natarajasana` | standing | hard | The dancer with the foot drawn to the head over the shoulder | - | [page](https://en.wikipedia.org/wiki/Natarajasana) | index A |
| - | `hasta-uttanasana` | Raised Arms Pose (Hasta Uttānāsana) | near variation | `urdhva-hastasana` | standing | easy | Arms overhead with the whole trunk arched back | surya-namaskara-sivananda, standing-general, backbends | [page](https://sivanandabahamas.org/daily-worship-of-sun-benefits-how-to-sun-salutations-surya-namaskar/) | sivananda.org |
| - | `ashva-sanchalanasana` | Equestrian Pose (Aśva Sañcālanāsana) | missing | - | standing | easy | Low lunge, hands on the floor beside the front foot, chest lifted. Its finished file stands in docs/AUTHORING.md | surya-namaskara-sivananda, beginners-first, backbends | [page](https://sivanandabahamas.org/daily-worship-of-sun-benefits-how-to-sun-salutations-surya-namaskar/) | sivananda.org |
| - | `urdhva-baddhanguliyasana` | Upward Salute, Fingers Interlaced (Ūrdhva Baddhāṅgulīyāsana) | near variation | `urdhva-hastasana` | standing | easy | Upward salute, fingers interlaced, palms to the ceiling | iyengar-standing, standing-general | [page](https://yogavastu.com/p/urdhva-baddanguliyasana/) | Iyengar Yoga London |
| - | `pranamasana` | Prayer Pose (Praṇāmāsana) | near variation | `samasthiti` | standing | easy | Standing upright, palms joined before the chest | surya-namaskara-sivananda | [page](https://sivanandabahamas.org/daily-worship-of-sun-benefits-how-to-sun-salutations-surya-namaskar/) | sivananda.org |
| - | `salabhasana-a` | Locust A (Śalabhāsana A) | near variation | `salabhasana` | backbend | easy | The locust with the backs of the hands on the floor beside the hips | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `salabhasana-b` | Locust B (Śalabhāsana B) | near variation | `salabhasana` | backbend | easy | The locust with the palms on the floor beside the waist, elbows bent | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | vinyasa chart (hands turn) |
| - | `kapotasana-b` | King Pigeon B (Kapotāsana B) | near variation | `kapotasana` | backbend | hard | From A the arms straighten, the hands stand on the floor beyond the feet, head free | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | vinyasa chart |
| - | `dwi-pada-sirsasana-b` | Both Feet Behind the Head B (Dvi Pāda Śīrṣāsana B) | missing | - | arm-balance | hard | Ankles behind the neck, the seat lifted on both hands | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `tittibhasana-b` | Firefly Pose B (Ṭiṭṭibhāsana B) | missing | - | forward-fold | hard | Standing fold, shoulders behind the knees, hands clasped behind the back. Used for the walk too | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | [Wikipedia](https://en.wikipedia.org/wiki/Tittibhasana) |
| - | `tittibhasana-c` | Firefly Pose C (Ṭiṭṭibhāsana C) | missing | - | forward-fold | hard | The same fold, feet turned out, hands joined in front of the ankles | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `karandavasana` | Himalayan Duck Pose (Kāraṇḍavāsana) | missing | - | inversion | hard | Forearm stand with the legs in lotus lowered onto the upper arms | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `parighasana-b` | Gate Pose B (Parighāsana B) | near variation | `parighasana` | twist | hard | Ashtanga's seated form: one leg folded back, the other straight out, trunk turned up and laid along it | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `gomukhasana-a` | Cow Face Pose A (Gomukhāsana A) | near variation | `gomukhasana` | seated | easy | Knees stacked, seated on the heel, both hands on the upper knee | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `supta-urdhva-pada-vajrasana` | Reclining Thunderbolt with Raised Foot (Supta Ūrdhva Pāda Vajrāsana) | missing | - | twist | hard | From a half lotus plough roll up to a bound seated twist, one leg folded back | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `mukta-hasta-sirsasana-c` | Free-Hand Headstand C (Mukta Hasta Śīrṣāsana C) | near variation | `salamba-sirsasana-ii` | inversion | easy | Headstand with straight arms spread wide to the sides | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `baddha-hasta-sirsasana-c` | Bound-Hand Headstand C (Baddha Hasta Śīrṣāsana C) | near variation | `sirsasana` | inversion | easy | Headstand with parallel forearms, palms on the floor beyond the head | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `baddha-hasta-sirsasana-d` | Bound-Hand Headstand D (Baddha Hasta Śīrṣāsana D) | near variation | `sirsasana` | inversion | hard | Headstand on the elbows, forearms folded up, hands at the shoulders | ashtanga-intermediate | [AYCT](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf) | none |
| - | `trikonasana-arm-over-ear` | Triangle with the Arm over the Ear (Trikoṇāsana) | near variation | `utthita-trikonasana` | standing | easy | Narrower stance, side bend, lower hand on the leg, upper arm over the ear | sivananda-basic | [page](https://artsandculture.google.com/story/3wXRABAh-SEJJQ) | none |
| - | `paschima-namaskarasana` | Reverse Prayer Pose (Paścima Namaskārāsana) | near variation | `samasthiti` | standing | easy | Standing upright, palms joined behind the back | iyengar-standing | [page](https://web.archive.org/web/2024/https://iyengaryogalondon.co.uk/wp-content/uploads/2022/01/Basic-Standing-Pose-Sequence.pdf) | none |

## Part 1b: have it under another name

| No. | Name in the book | Our id | Our name |
|---|---|---|---|
| 7 | Virabhadrasana I | `virabhadrasana-a` | Warrior I (Vīrabhadrāsana A) |
| 8 | Virabhadrasana II | `virabhadrasana-b` | Warrior II (Vīrabhadrāsana B) |
| 9 | Virabhadrasana III | `virabhadrasana-c` | Warrior III (Vīrabhadrāsana C) |
| 13 | Prasarita Padottanasana I | `prasarita-padottanasana-a` | Wide-Legged Forward Fold A (Prasārita Pādottānāsana A) |
| 34 | Paripurna Navasana | `navasana` | Boat Pose (Nāvāsana) |
| 48 | Tolasana | `utpluthih` | Scale Pose (Utpluthiḥ) |
| 59 | Janu Sirsasana | `janu-sirsasana-a` | Head-to-Knee Pose A (Jānu Śīrṣāsana A) |
| 64 | Marichyasana I | `marichyasana-a` | Marichi's Pose A (Marīcyāsana A) |
| 65 | Marichyasana II | `marichyasana-b` | Marichi's Pose B (Marīcyāsana B) |
| 74 | Salamba Sirsasana I | `sirsasana` | Headstand (Śīrṣāsana) |
| 75 | Urdhva Dandasana | `ardha-sirsasana` | Half Headstand (Ardha Śīrṣāsana) |
| 100 | Urdhva Padmasana in Sarvangasana | `urdhva-padmasana` | Upward Lotus Pose (Ūrdhva Padmāsana) |
| 103 | Pindasana in Sarvangasana | `pindasana` | Embryo Pose (Piṇḍāsana) |
| 114 | Marichyasana III | `marichyasana-c` | Marichi's Pose C (Marīcyāsana C) |
| 115 | Marichyasana IV | `marichyasana-d` | Marichi's Pose D (Marīcyāsana D) |

## Part 1c: have it

1 `tadasana`, 2 `vrksasana`, 3 `utthita-trikonasana`, 4 `parivrtta-trikonasana`, 5 `utthita-parsvakonasana`, 6 `parivrtta-parsvakonasana`, 10 `ardha-chandrasana`, 11 `utthita-hasta-padangusthasana`, 12 `parsvottanasana`, 15 `parighasana`, 16 `ustrasana`, 17 `utkatasana`, 18 `padangusthasana`, 19 `padahastasana`, 20 `uttanasana`, 21 `urdhva-prasarita-eka-padasana`, 22 `ardha-baddha-padmottanasana`, 23 `garudasana`, 25 `salabhasana`, 27 `dhanurasana`, 29 `chaturanga-dandasana`, 31 `bhujangasana`, 32 `urdhva-mukha-svanasana`, 33 `adho-mukha-svanasana`, 35 `dandasana`, 36 `ardha-navasana`, 37 `gomukhasana`, 38 `lolasana`, 39 `siddhasana`, 40 `virasana`, 41 `supta-virasana`, 44 `baddha-konasana`, 45 `padmasana`, 51 `matsyasana`, 52 `kukkutasana`, 53 `garbha-pindasana`, 55 `baddha-padmasana`, 56 `yoga-mudra`, 60 `parivrtta-janu-sirsasana`, 61 `ardha-baddha-padma-paschimottanasana`, 62 `triang-mukha-eka-pada-paschimottanasana`, 63 `krounchasana`, 66 `upavistha-konasana`, 67 `paschimottanasana`, 69 `urdhva-mukha-paschimottanasana`, 70 `ubhaya-padangusthasana`, 72 `purvottanasana`, 76 `salamba-sirsasana-ii`, 87 `salamba-sarvangasana`, 91 `halasana`, 92 `karnapidasana`, 93 `supta-konasana`, 105 `jathara-parivartanasana`, 106 `urdhva-prasarita-padasana`, 108 `supta-padangusthasana`, 109 `anantasana`, 110 `uttana-padasana`, 111 `setu-bandhasana`, 112 `bharadvajasana`, 123 `astavakrasana`, 126 `bhujapidasana`, 130 `pincha-mayurasana`, 132 `adho-mukha-vrksasana`, 133 `kurmasana`, 134 `supta-kurmasana`, 148 `tittibhasana`, 152 `bakasana`, 153 `parsva-bakasana`, 159 `eka-pada-koundinyasana-i`, 160 `eka-pada-koundinyasana`, 169 `hanumanasana`, 172 `urdhva-dhanurasana`, 175 `kapotasana`, 177 `dwi-pada-viparita-dandasana`, 200 `savasana`.

Points to decide when the pose is touched:

- `bakasana` is our bent-arm crow; Light on Yoga has straight arms (docs/library/references.md). Counted as had. A straight-arm crane would be one more easy variation.
- `matsyasana` and `ardha-chandrasana` have other arms in the book than in our figure. Counted as had.
- **Name clashes.** The book uses Eka Pada Sirsasana twice: in the headstand (82) and with the leg behind the head (135). Entry 82 therefore gets `eka-pada-salamba-sirsasana`, a name we made. Skandasana (136) is taken by our side lunge, so the book's form is `eka-pada-sirsasana-b`. Cakrasana is today an alias of `urdhva-dhanurasana` and must leave it when `chakrasana` is added. Makarasana is taken by our resting pose.
- `chakrasana`, `viparita-chakrasana`, `mandalasana` and `nakrasana` are movements. One moment of each can be drawn; `viparita-chakrasana` is better a sheet of three asanas we have.

## Part 2: series

| # | Series | id | State | Steps | To make first | Order may be reproduced |
|---|---|---|---|---|---|---|
| 1 | Sun Salutation A | `surya-namaskara-a` | bundled | 11 | 0 | Traditional. May be reproduced. |
| 2 | Sun Salutation B | `surya-namaskara-b` | bundled | 19 | 0 | Traditional. May be reproduced. |
| 3 | Sun Salutation, twelve positions | `surya-namaskara-sivananda` | new | 24 | 3 | Traditional and published by many schools. May be reproduced; write the words ourselves. |
| 4 | Ashtanga, Standing | `ashtanga-standing` | split | 23 | 0 | Traditional fixed order of one school, printed by many. May be reproduced. |
| 5 | Ashtanga, Primary Series | `ashtanga-primary-seated` | split | 31 | 0 | Traditional fixed order of one school. May be reproduced. |
| 6 | Ashtanga, Finishing | `ashtanga-finishing` | split | 18 | 0 | Traditional fixed order of one school. May be reproduced. |
| 7 | Ashtanga, Intermediate Series | `ashtanga-intermediate` | new | 47 | 28 | Traditional fixed order of one school. May be reproduced. Order from three charts that agree; take no photo and no chart layout. |
| 8 | Classical Twelve, Sivananda style | `sivananda-basic` | new | 14 | 1 | The fixed order of one school since 1960, printed openly by its centres. Order may be reproduced; not their words or pictures. |
| 9 | Classical Standing, in the Iyengar manner | `iyengar-standing` | new | 18 | 2 | Our own arrangement. No single fixed order exists; do not copy a teacher's sequence or the course tables of Light on Yoga. |
| 10 | Standing | `standing-general` | new | 16 | 2 | Our own. |
| 11 | Seated | `seated-general` | new | 17 | 2 | Our own. |
| 12 | First Practice | `beginners-first` | new | 17 | 1 | Our own. |
| 13 | Backbends | `backbends` | new | 17 | 4 | Our own. |
| 14 | Headstand and Shoulderstand | `inversions` | new | 17 | 7 | Our own arrangement of known variations. Light on Yoga has its own cycles; do not take their order or timings. |
| 15 | Evening Rest | `evening-rest` | new | 10 | 0 | Our own. |

`hatha-beginner` and the full `ashtanga-primary` are bundled and stay. "Split" means: cut from the bundled `ashtanga-primary`, no new data.

**On rights, not legal advice.** In the USA the Ninth Circuit held in 2015 that a yoga sequence is not protected by copyright, only the words and pictures that describe it ([Bikram's Yoga College v. Evolation Yoga](https://fairuse.stanford.edu/case/bikrams-yoga-college-v-evolation-yoga)). No ruling for the EU or Austria was found, so our rule is stricter: reproduce only orders that a whole school teaches and prints openly, write everything else ourselves, never take texts, photos or chart layouts. Whether "Sivananda" and "Iyengar" are protected as names was not checked; "in the manner of" and "style" are the safer titles. Bikram's 26 postures are left out on purpose: one author's selection.

**"Plaque lot of series".** No yoga series of that name or a similar one was found. By sound it could be "Black Lotus series", and a search for that found no series either. "And like a lot of series" fits the sentence best, which agrees with the plan. This is a reading, not a finding.

Sides: `both` = right, then left. Breath = the breath on which one enters, then the breaths held.

### 1. Sun Salutation A (`surya-namaskara-a`)

Bundled already. AYCT shows the same eleven drawings. Traditional. May be reproduced.

Sources: [yoga.dasa.ncsu.edu](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf).

- **Surya Namaskara A:** `samasthiti` (free); `urdhva-hastasana` (inhale); `uttanasana` (exhale); `ardha-uttanasana` (inhale); `chaturanga-dandasana` (exhale); `urdhva-mukha-svanasana` (inhale); `adho-mukha-svanasana` (exhale 5); `ardha-uttanasana` (inhale); `uttanasana` (exhale); `urdhva-hastasana` (inhale); `samasthiti` (exhale)

To make: nothing.

### 2. Sun Salutation B (`surya-namaskara-b`)

Bundled already. Traditional. May be reproduced.

Sources: [yoga.dasa.ncsu.edu](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf).

- **Surya Namaskara B:** `samasthiti` (free); `utkatasana` (inhale); `uttanasana` (exhale); `ardha-uttanasana` (inhale); `chaturanga-dandasana` (exhale); `urdhva-mukha-svanasana` (inhale); `adho-mukha-svanasana` (exhale); `virabhadrasana-a` (right, inhale); `chaturanga-dandasana` (exhale); `urdhva-mukha-svanasana` (inhale); `adho-mukha-svanasana` (exhale); `virabhadrasana-a` (left, inhale); `chaturanga-dandasana` (exhale); `urdhva-mukha-svanasana` (inhale); `adho-mukha-svanasana` (exhale 5); `ardha-uttanasana` (inhale); `uttanasana` (exhale); `utkatasana` (inhale); `samasthiti` (exhale)

To make: nothing.

### 3. Sun Salutation, twelve positions (`surya-namaskara-sivananda`)

Right leg steps back in 4 and the same foot comes forward in 9; the second half mirrors it. Our sides name the front leg, so 4 is `left` and 9 is `right`. Position 5 holds the breath. The Bahamas page gives "inhale and hold" there, sivananda.org "retaining the breath". Four rounds to begin with (sivananda.org). Traditional and published by many schools. May be reproduced; write the words ourselves.

Sources: [sivanandabahamas.org](https://sivanandabahamas.org/daily-worship-of-sun-benefits-how-to-sun-salutations-surya-namaskar/), [sivananda.org](https://web.archive.org/web/2023/https://sivananda.org/the-sun-salutation/).

- **Right side:** `pranamasana` **(make)** (exhale); `hasta-uttanasana` **(make)** (inhale); `uttanasana` (exhale); `ashva-sanchalanasana` **(make)** (left, inhale); `phalakasana` (hold); `ashtanga-namaskara` (exhale); `bhujangasana` (inhale); `adho-mukha-svanasana` (exhale); `ashva-sanchalanasana` **(make)** (right, inhale); `uttanasana` (exhale); `hasta-uttanasana` **(make)** (inhale); `samasthiti` (exhale)
- **Left side:** `pranamasana` **(make)** (exhale); `hasta-uttanasana` **(make)** (inhale); `uttanasana` (exhale); `ashva-sanchalanasana` **(make)** (right, inhale); `phalakasana` (hold); `ashtanga-namaskara` (exhale); `bhujangasana` (inhale); `adho-mukha-svanasana` (exhale); `ashva-sanchalanasana` **(make)** (left, inhale); `uttanasana` (exhale); `hasta-uttanasana` **(make)** (inhale); `samasthiti` (exhale)

To make: `pranamasana`, `hasta-uttanasana`, `ashva-sanchalanasana`.

### 4. Ashtanga, Standing (`ashtanga-standing`)

Cut out of the bundled sheet, which was checked against its sources in docs/library/references.md. Traditional fixed order of one school, printed by many. May be reproduced.

Sources: [ashtanga.yoga](https://ashtanga.yoga/primary-series-outline), [ayd.yoga](https://ayd.yoga/primary-series).

- **Standing sequence:** `padangusthasana` (exhale 5); `padahastasana` (exhale 5); `utthita-trikonasana` (both, exhale 5); `parivrtta-trikonasana` (both, exhale 5); `utthita-parsvakonasana` (both, exhale 5); `parivrtta-parsvakonasana` (both, exhale 5); `prasarita-padottanasana-a` (exhale 5); `prasarita-padottanasana-b` (exhale 5); `prasarita-padottanasana-c` (exhale 5); `prasarita-padottanasana-d` (exhale 5); `parsvottanasana` (both, exhale 5); `utthita-hasta-padangusthasana` (right, exhale 5); `utthita-hasta-padangusthasana-b` (right, exhale 5); `utthita-hasta-padangusthasana-c` (right, inhale 5); `utthita-hasta-padangusthasana` (left, exhale 5); `utthita-hasta-padangusthasana-b` (left, exhale 5); `utthita-hasta-padangusthasana-c` (left, inhale 5); `ardha-baddha-padmottanasana` (both, exhale 5); `utkatasana` (inhale 5); `virabhadrasana-a` (right, inhale 5); `virabhadrasana-a` (left, exhale 5); `virabhadrasana-b` (left, exhale 5); `virabhadrasana-b` (right, exhale 5)

To make: nothing.

### 5. Ashtanga, Primary Series (`ashtanga-primary-seated`)

The seated part alone. The bundled full practice stays as it is. Traditional fixed order of one school. May be reproduced.

Sources: [ashtanga.yoga](https://ashtanga.yoga/primary-series-outline), [ayd.yoga](https://ayd.yoga/primary-series).

- **Seated sequence:** `dandasana` (inhale 5); `paschimottanasana` (exhale 5); `paschimottanasana-b` (exhale 5); `purvottanasana` (inhale 5); `ardha-baddha-padma-paschimottanasana` (both, exhale 5); `triang-mukha-eka-pada-paschimottanasana` (both, exhale 5); `janu-sirsasana-a` (both, exhale 5); `janu-sirsasana-b` (both, exhale 5); `janu-sirsasana-c` (both, exhale 5); `marichyasana-a` (both, exhale 5); `marichyasana-b` (both, exhale 5); `marichyasana-c` (both, exhale 5); `marichyasana-d` (both, exhale 5); `navasana` (inhale 5); `bhujapidasana` (exhale 5); `kurmasana` (inhale 5); `supta-kurmasana` (inhale 5); `garbha-pindasana` (inhale 5); `kukkutasana` (inhale 5); `baddha-konasana-a` (exhale 5); `baddha-konasana-b` (exhale 5); `upavistha-konasana` (exhale 5); `upavistha-konasana-b` (inhale 5); `supta-konasana` (inhale 5); `supta-padangusthasana` (right, exhale 5); `supta-padangusthasana-b` (right, exhale 5); `supta-padangusthasana` (left, exhale 5); `supta-padangusthasana-b` (left, exhale 5); `ubhaya-padangusthasana` (inhale 5); `urdhva-mukha-paschimottanasana` (exhale 5); `setu-bandhasana` (inhale 5)

To make: nothing.

### 6. Ashtanga, Finishing (`ashtanga-finishing`)

Starts with the upward bow, as the bundled sheet does. Traditional fixed order of one school. May be reproduced.

Sources: [ashtanga.yoga](https://ashtanga.yoga/primary-series-outline), [ayd.yoga](https://ayd.yoga/primary-series).

- **Finishing sequence:** `urdhva-dhanurasana` (inhale 5); `paschimottanasana-d` (exhale 10); `salamba-sarvangasana` (inhale 10); `halasana` (exhale 8); `karnapidasana` (exhale 8); `urdhva-padmasana` (inhale 8); `pindasana` (exhale 8); `matsyasana` (inhale 8); `uttana-padasana` (inhale 8); `sirsasana` (inhale 15); `ardha-sirsasana` (exhale 10); `sirsasana-head-lifted` (inhale 10); `balasana` (free); `baddha-padmasana` (inhale); `yoga-mudra` (exhale 10); `padmasana` (inhale 10); `utpluthih` (inhale 10); `savasana` (free)

To make: nothing.

### 7. Ashtanga, Intermediate Series (`ashtanga-intermediate`)

Before it: both sun salutations and the standing part up to parsvottanasana. After it: the finishing part. Breaths and sides are from the vinyasa chart (one source): five where a posture is held; it gives no number for tittibhasana B and C (B walks five steps forward and five back), mayurasana and nakrasana (five hops forward, five back), so they stand with one breath here and the maker has to choose. Right side first, except pasasana, which turns left first. Dwi-pada-sirsasana-b is the lift out of A. In eka-pada-sirsasana the chart passes through the upright form on one inhale and holds the fold. Bakasana is done twice, the second time entered with a jump. Supta-vajrasana is held twice. In AYCT a helper holds the knees there. Tittibhasana has A to C on two charts, A to D on the third list, which may count the walk. Traditional fixed order of one school. May be reproduced. Order from three charts that agree; take no photo and no chart layout.

Sources: [ashtangayoga.info](https://web.archive.org/web/2014/http://www.ashtangayoga.info/asana-vinyasa/pdf/Vinyasa-Series2.pdf), [yoga.dasa.ncsu.edu](https://web.archive.org/web/20240605075255/https://yoga.dasa.ncsu.edu/wp-content/uploads/sites/47/2016/07/Ashtanga-IntermediateSeries.pdf), [anantamassage.com](https://www.anantamassage.com/yoga-asthanga-asanas-list-second_series/).

- **Twist and backbends:** `pasasana` **(make)** (left, inhale 5); `pasasana` **(make)** (right, inhale 5); `krounchasana` (both, exhale 5); `salabhasana-a` **(make)** (inhale 5); `salabhasana-b` **(make)** (inhale 5); `bhekasana` **(make)** (inhale 5); `dhanurasana` (inhale 5); `parsva-dhanurasana` **(make)** (both, exhale 5); `dhanurasana` (inhale 5); `ustrasana` (exhale 5); `laghu-vajrasana` **(make)** (exhale 5); `kapotasana` (exhale 5); `kapotasana-b` **(make)** (inhale 5); `supta-vajrasana` **(make)** (exhale 5); `supta-vajrasana` **(make)** (exhale 5)
- **Arm balances, twists, legs behind the head:** `bakasana` (inhale 5); `bakasana` (exhale 5); `bharadvajasana-ii` **(make)** (both, inhale 5); `ardha-matsyendrasana` (both, inhale 5); `eka-pada-sirsasana` **(make)** (right, inhale); `eka-pada-sirsasana-b` **(make)** (right, exhale 5); `eka-pada-sirsasana` **(make)** (left, inhale); `eka-pada-sirsasana-b` **(make)** (left, exhale 5); `dwi-pada-sirsasana` **(make)** (exhale 5); `dwi-pada-sirsasana-b` **(make)** (inhale); `yoganidrasana` **(make)** (exhale 5); `tittibhasana` (inhale 5); `tittibhasana-b` **(make)** (exhale); `tittibhasana-c` **(make)** (exhale)
- **Balances and hips:** `pincha-mayurasana` (inhale 5); `karandavasana` **(make)** (exhale 5); `mayurasana` **(make)** (inhale); `nakrasana` **(make)** (exhale); `vatayanasana` **(make)** (both, exhale 5); `parighasana-b` **(make)** (both, exhale 5); `gomukhasana-a` **(make)** (right, exhale 5); `gomukhasana` (right, inhale 5); `gomukhasana-a` **(make)** (left, exhale 5); `gomukhasana` (left, inhale 5); `supta-urdhva-pada-vajrasana` **(make)** (both, inhale 5)
- **Seven headstands:** `salamba-sirsasana-ii` (inhale 5); `mukta-hasta-sirsasana-b` **(make)** (inhale 5); `mukta-hasta-sirsasana-c` **(make)** (inhale 5); `sirsasana` (inhale 5); `baddha-hasta-sirsasana-b` **(make)** (inhale 5); `baddha-hasta-sirsasana-c` **(make)** (inhale 5); `baddha-hasta-sirsasana-d` **(make)** (inhale 5)

To make: `pasasana`, `salabhasana-a`, `salabhasana-b`, `bhekasana`, `parsva-dhanurasana`, `laghu-vajrasana`, `kapotasana-b`, `supta-vajrasana`, `bharadvajasana-ii`, `eka-pada-sirsasana`, `eka-pada-sirsasana-b`, `dwi-pada-sirsasana`, `dwi-pada-sirsasana-b`, `yoganidrasana`, `tittibhasana-b`, `tittibhasana-c`, `karandavasana`, `mayurasana`, `nakrasana`, `vatayanasana`, `parighasana-b`, `gomukhasana-a`, `supta-urdhva-pada-vajrasana`, `mukta-hasta-sirsasana-b`, `mukta-hasta-sirsasana-c`, `baddha-hasta-sirsasana-b`, `baddha-hasta-sirsasana-c`, `baddha-hasta-sirsasana-d`.

### 8. Classical Twelve, Sivananda style (`sivananda-basic`)

Step 10 is crow or mayurasana, the teacher chooses; the sheet takes crow. Rest in savasana between postures. Sources give no breath counts; the numbers here are ours. The fish has straight legs. The fixed order of one school since 1960, printed openly by its centres. Order may be reproduced; not their words or pictures.

Sources: [sivanandabahamas.org](https://sivanandabahamas.org/about-the-ashram/sivananda-yoga-classes/), [artsandculture.google.com](https://artsandculture.google.com/story/HQVRV8NUVt54LA), [en.wikipedia.org](https://en.wikipedia.org/wiki/Sivananda_yoga).

- **Rest:** `savasana` (free 10)
- **The twelve:** `sirsasana` (free 15); `salamba-sarvangasana` (free 15); `halasana` (free 10); `matsyasana-straight-legs` (free 8); `paschimottanasana` (free 10); `bhujangasana` (free 5); `salabhasana` (free 5); `dhanurasana` (free 5); `ardha-matsyendrasana` (both, free 8); `bakasana` (free 5); `padahastasana` (free 8); `trikonasana-arm-over-ear` **(make)** (both, free 8)
- **Rest:** `savasana` (free 30)

To make: `trikonasana-arm-over-ear`.

### 9. Classical Standing, in the Iyengar manner (`iyengar-standing`)

Two Iyengar schools put triangle, side angle, warriors, half moon, revolved triangle, parsvottanasana and prasarita in that general order; a syllabus lists the same family. Sources give holds of 30 to 45 seconds; the breaths are ours. Our own arrangement. No single fixed order exists; do not copy a teacher's sequence or the course tables of Light on Yoga.

Sources: [iyengaryogalondon.co.uk](https://web.archive.org/web/2024/https://iyengaryogalondon.co.uk/wp-content/uploads/2022/01/Basic-Standing-Pose-Sequence.pdf), [yogavastu.com](https://yogavastu.com/v/standing-poses-for-general-students-211/), [iyfno.no](https://iyfno.no/wp-content/uploads/2021/03/Level-1_Syllabus.pdf).

- **Standing tall:** `tadasana` (free 5); `urdhva-hastasana` (inhale 5); `urdhva-baddhanguliyasana` **(make)** (inhale 5); `paschima-namaskarasana` **(make)** (free 5); `vrksasana` (both, free 5)
- **Open to the side:** `utthita-trikonasana` (both, exhale 5); `virabhadrasana-b` (both, exhale 5); `utthita-parsvakonasana` (both, exhale 5); `ardha-chandrasana` (both, exhale 5)
- **Square to the front:** `virabhadrasana-a` (both, inhale 5); `virabhadrasana-c` (both, exhale 5); `parivrtta-trikonasana` (both, exhale 5); `parivrtta-parsvakonasana` (both, exhale 5); `parsvottanasana` (both, exhale 5)
- **Folding and rest:** `prasarita-padottanasana-a` (exhale 5); `uttanasana` (exhale 5); `adho-mukha-svanasana` (exhale 5); `savasana` (free 20)

To make: `urdhva-baddhanguliyasana`, `paschima-namaskarasana`.

### 10. Standing (`standing-general`)

Written here. Breaths ours. Our own.

Sources: none, the order is ours.

- **Arrive:** `tadasana` (free 5); `urdhva-baddhanguliyasana` **(make)** (inhale 5); `hasta-uttanasana` **(make)** (inhale); `uttanasana` (exhale 5)
- **Strong legs:** `utkatasana` (inhale 5); `high-lunge` (both, inhale 5); `virabhadrasana-b` (both, exhale 5); `viparita-virabhadrasana` (both, inhale 3); `utthita-parsvakonasana` (both, exhale 5); `utthita-trikonasana` (both, exhale 5)
- **Balance:** `vrksasana` (both, free 5); `garudasana` (both, free 5); `natarajasana` (both, inhale 5)
- **Settle:** `prasarita-padottanasana-a` (exhale 5); `malasana` (free 5); `tadasana` (free 5)

To make: `urdhva-baddhanguliyasana`, `hasta-uttanasana`.

### 11. Seated (`seated-general`)

Written here. Breaths ours. Our own.

Sources: none, the order is ours.

- **Sit:** `sukhasana` (free 8); `parsva-sukhasana` (both, exhale 5); `dandasana` (inhale 5)
- **Hips and folds:** `baddha-konasana` (free 8); `janu-sirsasana-a` (both, exhale 5); `maha-mudra` **(make)** (both, inhale 5); `upavistha-konasana` (exhale 5); `paschimottanasana` (exhale 8); `purvottanasana` (inhale 5)
- **Twist and centre:** `marichyasana-c` (both, exhale 5); `bharadvajasana` (both, exhale 5); `navasana` (inhale 5)
- **Quiet seats:** `gomukhasana` (both, free 5); `virasana` (free 5); `parvatasana` **(make)** (inhale 5); `padmasana` (free 10); `savasana` (free 20)

To make: `maha-mudra`, `parvatasana`.

### 12. First Practice (`beginners-first`)

For beginners, about 15 minutes, beside the bundled Hatha Beginner Flow (half an hour). Breaths ours. Our own.

Sources: none, the order is ours.

- **On the back:** `apanasana` (exhale 5); `supta-matsyendrasana` (both, exhale 5)
- **Hands and knees:** `bitilasana` (inhale); `marjaryasana` (exhale); `dandayamana-bharmanasana` (both, inhale 3); `balasana` (free 5)
- **Up:** `ashva-sanchalanasana` **(make)** (both, inhale 3); `adho-mukha-svanasana` (exhale 3); `ardha-uttanasana` (inhale); `tadasana` (free 5); `urdhva-hastasana` (inhale 3); `virabhadrasana-b` (both, exhale 3); `vrksasana` (both, free 3)
- **Down:** `salamba-bhujangasana` (inhale 5); `setu-bandha-sarvangasana` (inhale 5); `baddha-konasana` (free 5); `savasana` (free 20)

To make: `ashva-sanchalanasana`.

### 13. Backbends (`backbends`)

Written here. Breaths ours. Our own.

Sources: none, the order is ours.

- **Warm:** `bitilasana` (inhale); `marjaryasana` (exhale); `ashva-sanchalanasana` **(make)** (both, inhale 5); `hasta-uttanasana` **(make)** (inhale)
- **Prone:** `salamba-bhujangasana` (inhale 5); `bhujangasana` (inhale 5); `salabhasana` (inhale 5); `bhekasana` **(make)** (inhale 5); `dhanurasana` (inhale 5); `parsva-dhanurasana` **(make)** (both, exhale 5); `balasana` (free 5)
- **Kneeling and up:** `ustrasana` (inhale 5); `setu-bandha-sarvangasana` (inhale 5); `urdhva-dhanurasana` (inhale 5)
- **Undo:** `apanasana` (exhale 5); `supta-matsyendrasana` (both, exhale 5); `savasana` (free 20)

To make: `ashva-sanchalanasana`, `hasta-uttanasana`, `bhekasana`, `parsva-dhanurasana`.

### 14. Headstand and Shoulderstand (`inversions`)

Written here. Breaths ours. For experienced people. Our own arrangement of known variations. Light on Yoga has its own cycles; do not take their order or timings.

Sources: [iyfno.no](https://iyfno.no/wp-content/uploads/2021/03/Level-1_Syllabus.pdf).

- **Headstand:** `adho-mukha-svanasana` (exhale 5); `sirsasana` (free 15); `eka-pada-salamba-sirsasana` **(make)** (both, exhale 3); `parsvaika-pada-sirsasana` **(make)** (both, exhale 3); `parsva-sirsasana` **(make)** (both, exhale 3); `parivrttaikapada-sirsasana` **(make)** (both, exhale 3); `ardha-sirsasana` (exhale 5); `balasana` (free 8)
- **Shoulderstand:** `salamba-sarvangasana` (free 15); `parsvaika-pada-sarvangasana` **(make)** (both, exhale 3); `eka-pada-sarvangasana` **(make)** (both, exhale 3); `halasana` (exhale 8); `parsva-halasana` **(make)** (both, exhale 3); `supta-konasana` (exhale 5); `karnapidasana` (exhale 5)
- **Counter and rest:** `matsyasana-straight-legs` (inhale 5); `savasana` (free 20)

To make: `eka-pada-salamba-sirsasana`, `parsvaika-pada-sirsasana`, `parsva-sirsasana`, `parivrttaikapada-sirsasana`, `parsvaika-pada-sarvangasana`, `eka-pada-sarvangasana`, `parsva-halasana`.

### 15. Evening Rest (`evening-rest`)

Written here. Breaths ours. Our own.

Sources: none, the order is ours.

- **Let go:** `supta-baddha-konasana` (free 15); `adho-mukha-virasana` (free 10); `uttana-shishosana` (free 8)
- **Fold and turn:** `janu-sirsasana-a` (both, exhale 8); `paschimottanasana` (exhale 10); `sucirandhrasana` (both, free 8); `supta-matsyendrasana` (both, exhale 8)
- **Rest:** `ananda-balasana` (free 8); `viparita-karani` (free 20); `savasana` (free 40)

To make: nothing.

## Part 3: order of work

First what more than one series needs, then by series in the order of the plan (sun salutation, standing, seated, beginners, Ashtanga Intermediate, Sivananda, Iyengar), then backbends and inversions, then the rest of the book: easy before hard. Batches of eight.

1. `hasta-uttanasana`, `ashva-sanchalanasana`, `urdhva-baddhanguliyasana`, `bhekasana`, `parsva-dhanurasana`, `pranamasana`, `maha-mudra`, `parvatasana`
2. `pasasana`, `salabhasana-a`, `salabhasana-b`, `laghu-vajrasana`, `kapotasana-b`, `supta-vajrasana`, `bharadvajasana-ii`, `eka-pada-sirsasana`
3. `eka-pada-sirsasana-b`, `dwi-pada-sirsasana`, `dwi-pada-sirsasana-b`, `yoganidrasana`, `tittibhasana-b`, `tittibhasana-c`, `karandavasana`, `mayurasana`
4. `nakrasana`, `vatayanasana`, `parighasana-b`, `gomukhasana-a`, `supta-urdhva-pada-vajrasana`, `mukta-hasta-sirsasana-b`, `mukta-hasta-sirsasana-c`, `baddha-hasta-sirsasana-b`
5. `baddha-hasta-sirsasana-c`, `baddha-hasta-sirsasana-d`, `trikonasana-arm-over-ear`, `paschima-namaskarasana`, `eka-pada-salamba-sirsasana`, `parsvaika-pada-sirsasana`, `parsva-sirsasana`, `parivrttaikapada-sirsasana`
6. `parsvaika-pada-sarvangasana`, `eka-pada-sarvangasana`, `parsva-halasana`, `prasarita-padottanasana-ii`, `makarasana-in-salabhasana`, `paryankasana`, `simhasana`, `goraksasana`
7. `urdhva-mukha-paschimottanasana-ii`, `salamba-sirsasana-iii`, `urdhva-padmasana-in-sirsasana`, `salamba-sarvangasana-ii`, `niralamba-sarvangasana-i`, `niralamba-sarvangasana-ii`, `uttana-mayurasana`, `eka-pada-setu-bandha-sarvangasana`
8. `malasana-ii`, `dwi-hasta-bhujasana`, `samakonasana`, `supta-trivikramasana`, `eka-pada-urdhva-dhanurasana`, `eka-pada-viparita-dandasana-i`, `sanmukhi-mudra`, `simhasana-ii`
9. `parivrtta-paschimottanasana`, `akarna-dhanurasana`, `parsva-urdhva-padmasana-in-sirsasana`, `pindasana-in-sirsasana`, `parsva-sarvangasana`, `parsva-urdhva-padmasana-in-sarvangasana`, `uttana-padma-mayurasana`, `parsva-pindasana`
10. `chakrasana`, `ardha-matsyendrasana-i`, `malasana-i`, `ardha-matsyendrasana-ii`, `ardha-matsyendrasana-iii`, `paripurna-matsyendrasana`, `eka-hasta-bhujasana`, `padma-mayurasana`
11. `hamsasana`, `sayanasana`, `buddhasana`, `kapilasana`, `bhairavasana`, `kala-bhairavasana`, `chakorasana`, `durvasasana`
12. `ruchikasana`, `viranchyasana-i`, `viranchyasana-ii`, `vasisthasana-b`, `kasyapasana`, `visvamitrasana`, `urdhva-kukkutasana`, `parsva-kukkutasana`
13. `galavasana`, `eka-pada-galavasana`, `dwi-pada-koundinyasana`, `eka-pada-bakasana-i`, `eka-pada-bakasana-ii`, `yogadandasana`, `supta-bhekasana`, `mulabandhasana`
14. `vamadevasana-i`, `vamadevasana-ii`, `kandasana`, `viparita-chakrasana`, `eka-pada-viparita-dandasana-ii`, `chakra-bandhasana`, `mandalasana`, `vrschikasana`
15. `vrschikasana-ii`, `eka-pada-rajakapotasana-i`, `valakhilyasana`, `eka-pada-rajakapotasana-ii`, `eka-pada-rajakapotasana-iii`, `eka-pada-rajakapotasana-iv`, `bhujangasana-ii`, `rajakapotasana`
16. `padangustha-dhanurasana`, `gherandasana-i`, `gherandasana-ii`, `kapinjalasana`, `sirsa-padasana`, `ganda-bherundasana`, `viparita-salabhasana`, `tiriang-mukhottanasana`
17. `natarajasana-b`

The series are complete after number 43 (batch 6). `ashva-sanchalanasana` is nearly free: its finished YAML stands in docs/AUTHORING.md.

## Not confirmed in two sources

- **Forms with one source (54):** `prasarita-padottanasana-ii`, `makarasana-in-salabhasana`, `paryankasana`, `sanmukhi-mudra`, `parvatasana`, `simhasana-ii`, `parivrtta-paschimottanasana`, `urdhva-mukha-paschimottanasana-ii`, `salamba-sirsasana-iii`, `eka-pada-salamba-sirsasana`, `parsva-urdhva-padmasana-in-sirsasana`, `pindasana-in-sirsasana`, `salamba-sarvangasana-ii`, `eka-pada-sarvangasana`, `parsvaika-pada-sarvangasana`, `uttana-mayurasana`, `parsva-urdhva-padmasana-in-sarvangasana`, `uttana-padma-mayurasana`, `parsva-pindasana`, `chakrasana`, `dwi-hasta-bhujasana`, `buddhasana`, `kapilasana`, `ruchikasana`, `viranchyasana-i`, `viranchyasana-ii`, `kasyapasana`, `visvamitrasana`, `supta-bhekasana`, `vamadevasana-i`, `vamadevasana-ii`, `kandasana`, `viparita-chakrasana`, `valakhilyasana`, `bhujangasana-ii`, `rajakapotasana`, `padangustha-dhanurasana`, `gherandasana-i`, `gherandasana-ii`, `kapinjalasana`, `sirsa-padasana`, `viparita-salabhasana`, `salabhasana-a`, `dwi-pada-sirsasana-b`, `tittibhasana-c`, `karandavasana`, `parighasana-b`, `gomukhasana-a`, `supta-urdhva-pada-vajrasana`, `mukta-hasta-sirsasana-c`, `baddha-hasta-sirsasana-c`, `baddha-hasta-sirsasana-d`, `trikonasana-arm-over-ear`, `paschima-namaskarasana`. For those in the book the name, page and plate are confirmed twice; only the form is not.
- A Wikipedia page in "second source" names the posture; not every one describes the form in detail.
- Ashtanga Intermediate: the order is in three sources, the letters of tittibhasana differ (A to C or A to D), and the breaths and the first sides are from the vinyasa chart alone.
- The names Urdhva Baddhanguliyasana and Paschima Namaskarasana: spellings vary between the two Iyengar schools; the Sanskrit accents of all proposed names were not checked one by one.
- The breath of the twelve-step sun salutation was read on two pages of the same organisation. Wikipedia describes the Sivananda sequence with other postures.
- Rights in the EU, and the protection of school names.
- Difficulty: a judgement, no figure was tried.

