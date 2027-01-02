# E14 - The whole library: Light on Yoga and many series

Status: open. The owner's order of 2027-01-01: every asana of Light on Yoga, Ashtanga and a lot of other series, integrated perfectly, by a fixed process that scales.

129 asanas are to be made. The list is `docs/library/to-make.json`, in order of need; where each comes from is in `research-2027-01/library-gap.md`. An asana leaves the list in the commit
that brings it into the library, and a test keeps both in step, so none can be forgotten. All series are complete after the first 43.

Rules: names and the fact that an asana exists are taken from books, never their text, photos or course tables. No asana from one source alone. Our series carry no name of a teacher or a
living school in their title. An asana that 21 bones cannot show truthfully stays on the list with the reason.

### E14-01 The process
- Goal: an agent that knows nothing of the library can make a batch of eight asanas and a series from one page.
- Files: `docs/library/new-asana.md` (new), `docs/library/to-make.json`, `tests/library/`.
- Steps: two sources, YAML, lint, four views in two styles, pose-reviewer, Astra, the generated files, the list. A series is one file and never code: it appears on the start screen by itself.
- Proof: batch 1 was made by it, and batch 2 by another agent with the page alone.
- Depends on: nothing. Size: M.

### E14-02 Ashtanga in its parts
- Goal: Standing, Primary, Finishing as series of their own beside the full practice. No new asana is needed.
- Files: `packages/library/poses/sheets/`.
- Proof: together they are the full practice, step by step (test).
- Depends on: nothing. Size: S.

### E14-03 Evening Rest
- Goal: a quiet series of ten steps from asanas we have.
- Depends on: nothing. Size: S. Files: `packages/library/poses/sheets/`. Proof: lint, looked at, order and breaths as in the research.

### E14-04 Series on the start screen
- Goal: 15 series and more can be found: an order, a level and a length for each, and the long list under "All series".
- Files: `packages/library/poses/sheets/`, `docs/spec/format-v4.md` if a sheet needs a field for it, `apps/studio/src/screens/home/`.
- Proof: a new file in the folder shows up without a change of code (test).
- Depends on: E12-05. Size: M.

### E14-05 Names that meet each other
- Goal: every asana is found under every usual name, and no two share one.
- Steps: Cakrasana becomes the backward roll and is no alias of `urdhva-dhanurasana` any more; the Skandasana of the book is `eka-pada-sirsasana-b`, because our side lunge has that name; 15 asanas get the other name the book uses.
- Files: `packages/library/poses/`, `tests/library/`.
- Depends on: E14-01. Size: S. Proof: `tests/library/names-and-tags.test.ts` and a search for all 200 names of the book.


### E14-06 Asanas, batch 1
- Goal: in the library and checked: `hasta-uttanasana`, `ashva-sanchalanasana`, `urdhva-baddhanguliyasana`, `bhekasana`, `parsva-dhanurasana`, `pranamasana`, `maha-mudra`, `parvatasana`.
- Hard to draw: 0 of 8. Needed by: ashtanga-intermediate, backbends, beginners-first, iyengar-standing, light-on-yoga, seated-general, standing-general, surya-namaskara-sivananda.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01. Size: L (split: make, review, repair).

### E14-07 Asanas, batch 2
- Goal: in the library and checked: `pasasana`, `salabhasana-a`, `salabhasana-b`, `laghu-vajrasana`, `kapotasana-b`, `supta-vajrasana`, `bharadvajasana-ii`, `eka-pada-sirsasana`.
- Hard to draw: 5 of 8. Needed by: ashtanga-intermediate, light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-06. Size: L (split: make, review, repair).

### E14-08 Asanas, batch 3
- Goal: in the library and checked: `eka-pada-sirsasana-b`, `dwi-pada-sirsasana`, `dwi-pada-sirsasana-b`, `yoganidrasana`, `tittibhasana-b`, `tittibhasana-c`, `karandavasana`, `mayurasana`.
- Hard to draw: 8 of 8. Needed by: ashtanga-intermediate, light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-07. Size: L (split: make, review, repair).

### E14-09 Asanas, batch 4
- Goal: in the library and checked: `nakrasana`, `vatayanasana`, `parighasana-b`, `gomukhasana-a`, `supta-urdhva-pada-vajrasana`, `mukta-hasta-sirsasana-b`, `mukta-hasta-sirsasana-c`, `baddha-hasta-sirsasana-b`.
- Hard to draw: 3 of 8. Needed by: ashtanga-intermediate, light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-08. Size: L (split: make, review, repair).

### E14-10 Asanas, batch 5
- Goal: in the library and checked: `baddha-hasta-sirsasana-c`, `baddha-hasta-sirsasana-d`, `trikonasana-arm-over-ear`, `paschima-namaskarasana`, `eka-pada-salamba-sirsasana`, `parsvaika-pada-sirsasana`, `parsva-sirsasana`, `parivrttaikapada-sirsasana`.
- Hard to draw: 2 of 8. Needed by: ashtanga-intermediate, inversions, iyengar-standing, light-on-yoga, sivananda-basic.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-09. Size: L (split: make, review, repair).

### E14-11 Asanas, batch 6
- Goal: in the library and checked: `parsvaika-pada-sarvangasana`, `eka-pada-sarvangasana`, `parsva-halasana`, `prasarita-padottanasana-ii`, `makarasana-in-salabhasana`, `paryankasana`, `simhasana`, `goraksasana`.
- Hard to draw: 1 of 8. Needed by: inversions, light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-10. Size: L (split: make, review, repair).

### E14-12 Asanas, batch 7
- Goal: in the library and checked: `urdhva-mukha-paschimottanasana-ii`, `salamba-sirsasana-iii`, `urdhva-padmasana-in-sirsasana`, `salamba-sarvangasana-ii`, `niralamba-sarvangasana-i`, `niralamba-sarvangasana-ii`, `uttana-mayurasana`, `eka-pada-uttana-mayurasana`, `eka-pada-setu-bandha-sarvangasana`.
- Hard to draw: 0 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-11. Size: L (split: make, review, repair).

### E14-13 Asanas, batch 8
- Goal: in the library and checked: `malasana-ii`, `dwi-hasta-bhujasana`, `samakonasana`, `supta-trivikramasana`, `eka-pada-urdhva-dhanurasana`, `eka-pada-viparita-dandasana-i`, `sanmukhi-mudra`, `simhasana-ii`.
- Hard to draw: 2 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-12. Size: L (split: make, review, repair).

### E14-14 Asanas, batch 9
- Goal: in the library and checked: `parivrtta-paschimottanasana`, `akarna-dhanurasana`, `parsva-urdhva-padmasana-in-sirsasana`, `pindasana-in-sirsasana`, `parsva-sarvangasana`, `parsva-urdhva-padmasana-in-sarvangasana`, `uttana-padma-mayurasana`, `parsva-pindasana-in-sarvangasana`.
- Hard to draw: 8 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-13. Size: L (split: make, review, repair).

### E14-15 Asanas, batch 10
- Goal: in the library and checked: `chakrasana`, `ardha-matsyendrasana-i`, `malasana-i`, `ardha-matsyendrasana-ii`, `ardha-matsyendrasana-iii`, `paripurna-matsyendrasana`, `eka-hasta-bhujasana`, `padma-mayurasana`.
- Hard to draw: 8 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-14. Size: L (split: make, review, repair).

### E14-16 Asanas, batch 11
- Goal: in the library and checked: `hamsasana`, `sayanasana`, `buddhasana`, `kapilasana`, `bhairavasana`, `kala-bhairavasana`, `chakorasana`, `durvasasana`.
- Hard to draw: 8 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-15. Size: L (split: make, review, repair).

### E14-17 Asanas, batch 12
- Goal: in the library and checked: `ruchikasana`, `viranchyasana-i`, `viranchyasana-ii`, `vasisthasana-leg-raised`, `kasyapasana`, `visvamitrasana`, `urdhva-kukkutasana`, `parsva-kukkutasana`.
- Hard to draw: 8 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-16. Size: L (split: make, review, repair).

### E14-18 Asanas, batch 13
- Goal: in the library and checked: `galavasana`, `eka-pada-galavasana`, `dwi-pada-koundinyasana`, `eka-pada-bakasana-i`, `eka-pada-bakasana-ii`, `yogadandasana`, `supta-bhekasana`, `mulabandhasana`.
- Hard to draw: 8 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-17. Size: L (split: make, review, repair).

### E14-19 Asanas, batch 14
- Goal: in the library and checked: `vamadevasana-i`, `vamadevasana-ii`, `kandasana`, `eka-pada-viparita-dandasana-ii`, `chakra-bandhasana`, `mandalasana`, `vrschikasana-i`, `vrschikasana-ii`.
- Hard to draw: 8 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-18. Size: L (split: make, review, repair).

### E14-20 Asanas, batch 15
- Goal: in the library and checked: `eka-pada-rajakapotasana-i`, `valakhilyasana`, `eka-pada-rajakapotasana-ii`, `eka-pada-rajakapotasana-iii`, `eka-pada-rajakapotasana-iv`, `bhujangasana-ii`, `rajakapotasana`, `padangustha-dhanurasana`.
- Hard to draw: 8 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-19. Size: L (split: make, review, repair).

### E14-21 Asanas, batch 16
- Goal: in the library and checked: `gherandasana-i`, `gherandasana-ii`, `kapinjalasana`, `sirsa-padasana`, `ganda-bherundasana`, `viparita-salabhasana`, `tiriang-mukhottanasana`, `natarajasana-full`.
- Hard to draw: 8 of 8. Needed by: light-on-yoga.
- Steps, files and proof: as the process of E14-01. Depends on: E14-01, E14-20. Size: L (split: make, review, repair).

### E14-22 Sun Salutation with twelve positions, First Practice, Classical Twelve
- Goal: three series. Needs `pranamasana`, `hasta-uttanasana`, `ashva-sanchalanasana` and what the research names.
- Files: `packages/library/poses/sheets/`. Proof: lint, looked at by pose-reviewer and Astra, source in `docs/library/references.md`. Depends on: the batches with their asanas. Size: M.

### E14-23 General Standing, General Seated, Classical Standing
- Goal: three series in our own order: standing for everybody, seated for everybody, and a precise standing series in the classical manner.
- Files, proof and dependencies: as E14-22. Size: M.

### E14-24 Backbends, Headstand and Shoulderstand
- Goal: two series in our own order.
- Files, proof and dependencies: as E14-22. Size: M.

### E14-25 Ashtanga Intermediate
- Goal: the whole second series, 47 steps. Breaths are left out where no source gives them.
- Files, proof and dependencies: as E14-22. Needs 28 new asanas. Size: M.

### E14-26 The wheel from standing and back, as a sheet
- Goal: Viparita Cakrasana is a movement through three asanas we have, so it is a short sheet and no asana.
- Files: `packages/library/poses/sheets/`. Depends on: E14-01. Size: S. Proof: as E14-22.

### E14-27 More series
- Goal: the next ten series, chosen with what teachers look for: neck and shoulders, lower back, hips, morning, chair, pregnancy only with a qualified source, Ashtanga third series.
- Steps: a list with sources first, as in the research of 2027-01-01; then one ticket for each, here.
- Depends on: E14-25. Size: L (split by series).

### E14-28 Nothing of the book is missing
- Goal: all 200 asanas of Light on Yoga are found by their name, or stand on the list with the reason why not.
- Proof: a test over the 200 names.
- Depends on: E14-21. Size: S.

### E14-29 No part of a figure goes through another
- Goal: the 18 asanas that `tests/library/overlaps.test.ts` lists as known are repaired, and the list is empty.
- Found with `npm run overlaps`: the shortest move that takes two parts apart, measured on the body of `core/body.ts`. The limit is 0.032 of stature, just above
  the foot of a Lotus in the thigh (0.031), and 0.022 for a hand in a part it cannot grip, because a hand is 0.018 thick.
- Worst first: `marichyasana-a`, `parsvottanasana`, `bakasana`, `supta-kurmasana`. Then `marichyasana-d`, `urdhva-padmasana`,
  `urdhva-prasarita-eka-padasana`, `marichyasana-c`, `pindasana`, `utpluthih`, `utthita-hasta-padangusthasana`, `marichyasana-b`,
  `ardha-baddha-padmottanasana`, `samasthiti`, `janu-sirsasana-c`, `viparita-virabhadrasana`, `sucirandhrasana`, `prasarita-padottanasana-b`.
- Done: `marichyasana-a`, `parsvottanasana`, `bakasana`, `supta-kurmasana`, `marichyasana-d`, `urdhva-padmasana`,
  `urdhva-prasarita-eka-padasana`, `marichyasana-c`, `pindasana`, `utpluthih`, `marichyasana-b`, `samasthiti`,
  `janu-sirsasana-c`, `sucirandhrasana`, `prasarita-padottanasana-b`, `utthita-hasta-padangusthasana`,
  `ardha-baddha-padmottanasana`, `viparita-virabhadrasana`. Left: none.
- Steps: for each, correct the figure against its entry in `docs/library/references.md` and take it off the list in the same commit. Where the two parts press
  on each other in the real asana and the figure is right, say so in the ticket and find a better limit for that pair; never lengthen the list.
- Files: the pose files, `tests/library/overlaps.test.ts`, golden, revisions. Depends on: E14-01. Size: L (split: five at a time).
- Proof: the test, and the pose-reviewer on every changed asana.

### E14-30 Every asana keeps its balance
- Goal: in every asana the middle of the mass is over what carries it, as in E14-29 no part is in another. The list of known ones in
  `tests/library/balance.test.ts` is empty.
- Measure: `scripts/balance.ts`. The shares of the mass are those of de Leva 1996, table 4 (the source with its link is in the file). The base is the area between
  the faces that all parts put on the floor: whole soles, hands, seat, back, head. Before, each round part counted with its lowest point only, and the shares were
  estimates: `supta-padangusthasana`, who lies on the back, and `viparita-virabhadrasana` were faults of that measure. `utkata-konasana` was none: its hips were 0.15 behind its ankles.
- Worst first: `utthita-hasta-padangusthasana-b` 0.122, `utkata-konasana` 0.089, `utthita-hasta-padangusthasana` 0.071, `vrksasana` 0.069,
  `virabhadrasana-c` 0.064, `utthita-hasta-padangusthasana-c` 0.063, `baddha-utthita-parsvakonasana` 0.061, `ardha-baddha-padmottanasana` 0.033,
  `svarga-dvijasana` 0.032, `eka-pada-koundinyasana-i` 0.017, `baddha-virabhadrasana` 0.014 of stature outside the base.
- Done: `vrksasana`, `utthita-hasta-padangusthasana` with its B and C, `ardha-baddha-padmottanasana`, `utkata-konasana`, `virabhadrasana-c`,
  `baddha-utthita-parsvakonasana`, `svarga-dvijasana`, `eka-pada-koundinyasana-i`, `baddha-virabhadrasana`. Left: none.
- Steps: in a balance on one leg the hip moves over the foot, in a squat the hips come forward between the feet. Correct the figure, keep its claims, take it off the list in the same commit.
- Files: `scripts/balance.ts`, `tests/library/balance.test.ts`, the pose files, golden, revisions. Depends on: E14-01, E14-29. Size: M.
- Proof: the test, and the pose-reviewer on every changed asana.

### E14-31 Who lies, lies, also in a small picture
- Goal: no lying figure reads as a standing one. Corpse Pose, the supine twist and Reclining Bound Angle did: seen from straight above, the mat is an upright strip.
- Done: all seven that were seen from straight above are seen slantwise from 45 degrees: `savasana`, `supta-baddha-konasana`, `supta-virasana`,
  `supta-padangusthasana-b`, `supta-matsyendrasana`, `jathara-parivartanasana` from azimuth -60, `makarasana` from -120. Rule 4 of "The camera" in `docs/library/README.md` says so now.
- Files: the pose files, `docs/library/README.md`, `tests/library/cameras.test.ts`, golden, revisions. Depends on: E14-01. Size: S.
- Proof: a test that no own camera looks down from more than 45 degrees, and the pictures at the size of a cell.
