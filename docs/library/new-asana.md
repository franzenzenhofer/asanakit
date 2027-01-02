# A batch of new asanas

Eight asanas make one batch; a ticket in `docs/roadmap/E14-library.md` names them, and [to-make.json](to-make.json) has names, family and a first
source. How a file is written is in [AUTHORING.md](../AUTHORING.md), the rules for names, family, tags, side and camera in [README.md](README.md).
The id in the list follows [the rule for ids](README.md#the-id) already. Do not add one to the lists of old ids in `tests/library/names-and-tags.test.ts`.

## For each asana

1. **Two sources.** Look at two independent pictures, or one picture and one exact description. Take facts only: no text, photo or chart layout.
   Write the entry in [references.md](references.md), in the section of its family: sources, `Form:`, `Note:` for where they differ. A book counts
   by page and plate. Only one source found: the asana stays in `to-make.json`, with the reason in a key `"waits"`.
2. **Claims.** Write `expect` and `contact` from the form, before there is a figure. A claim that fails is a wrong figure: never loosen it. Only a
   claim of the form a source does not give may be taken out.
   **An asana on one leg always claims two ways:** that of its standing foot and that of its lifted leg, with `forward`, `backward`, `leftward` or
   `rightward`. Example: `{ forward: [ ankleL, toeL ] }` and `{ rightward: [ hipJointR, ankleR ] }`; for a bent leg from the hip to the knee. Where the
   lifted leg goes straight up or hangs down, it has no way seen from above: `stacked` says it then. Without these claims lint passes a leg that should go
   sideways and goes half forward. That the standing sole is flat is checked by `tests/library/standing-feet.test.ts`.
3. **The figure.** Start from the nearest bundled asana, from the floor up. A form of another asana with the same limbs is a variation (`extends`);
   then add it to `tests/library/variations.test.ts`. What lies on the floor is measured at the skin and not at the joint (`core/floor.ts`): a wrist or
   a hip joint at height 0 is too low. A rounded back rests between two joints, where spine and thorax meet, and that place has no name: `chest` is the top of the
   thorax. Tilt the figure until the thorax lies flat, or the lines push that place through the floor, which no test sees. Look from the front.
   Muscles: what a teacher would name, with `L` or `R` when only one side does it. `tests/render/muscles-in-sight.test.ts` fails on one that lies open to a
   camera and is not in the picture. Look at it there: when another muscle or a part covers it, it goes into `NOT_DRAWN` with that reason.
   `drishti` only when a source gives a gaze. `review` names pages that the entry in references.md has.
4. **Lint:** `npm run -s dev -- lint <file>`, for a variation without a file, because it needs its base.
5. **Overlaps:** `npm run -s overlaps -- <id> ...` lists which parts are in each other and how deep, and whether the weight is outside what carries it.
   Lint does not see an arm that goes through a leg. `tests/library/overlaps.test.ts` has the limits; its list of known ones only gets shorter, so a
   new asana has to be within them. Ask of each overlap if flesh gives way there. The weight has to be over what carries it, `tests/library/balance.test.ts`; a prop carries nothing there.
   **Hands that carry the back** or rest on the waist: a claim like `within: 0.12` of a hip or the waist also holds for a hand in the air beside it. Put the
   asana into `ON_IT` in `tests/library/hands-on-trunk.test.ts`; it measures from the hand to the skin of the trunk. Its list of known ones only gets shorter.
   **Limbs that cross:** a shin under the other thigh and a shin over it can both be free of overlaps, and only one of them is the asana. Compare with the source which limb
   lies over which. Then `npm run -s limb-order -- <id>` prints the side on which each pair passes, for `tests/library/limb-order.json`. From then on a test holds
   the figure to it. If that test fails after a change of the figure, repair the figure and not the fact.
6. **Look:** `npm run look -- <id> <id> ...` writes two pictures into `out/look/`: `selected-...` from the own camera and three sides, `batch-...`
   in Hand-drawn and Anatomy from front, side, three-quarter and back. Put the source beside them and ask:
   - Would a teacher name this asana from the small own view alone? Is it the right side?
   - Does the own camera show what sets the asana apart from its parent? Name that thing, then turn the camera until it is seen: forearms
     behind the head, a turned hip or a leg out to the side are hidden from the camera of the plain headstand. Look in Anatomy too: a trunk may hide the head.
   - Does the face look where the source says, and does the head go on from the line of the neck, neither hanging nor broken?
   - Is every part of the back bent the way the source bends it? Compare pelvis, spine and thorax: a back that should arch must not be round.
   - Does every hand that holds something reach it? Measure it with `asanakit landmarks`, both sides, and claim it in `expect` within 0.03 or so.
   - Does each arm of a bind go round the right side of the leg? Look from the top too: it shows at once if an arm is inside or outside.
   - Are palm and sole the right way, also after a refit? A hand that touches can touch with its back, and no outline from the side shows it. Does anything float, sink in or pass through? Is the weight over what carries it?
   - Is each stretched muscle on the long side? Does the description say only what the figure shows?
   - Does it differ clearly from its nearest neighbour? Correct and look again until every answer is yes, in every view.
7. **Leave it out** when the rig cannot show what makes it this asana (fingers, a round single vertebra, a bind that only closes outside the joint
   ranges), when the source shows a passage and not a shape that is held (a hop, a way in), or when lint stays red. It stays in `to-make.json` with the reason in `"waits"`. A warning may stay only for a folded leg turned out as
   in Lotus, with a line in `docs/roadmap/E6-lint-findings.md`.

## A series

A series is one file, `packages/library/poses/sheets/<id>.sheet.yaml`, and never code. Order, sides and breaths come from a source in references.md;
a number without a source is left out, and a series of our own says there that it is ours. No teacher or living school in its name. A section taken from
another sheet has `derivedFrom`. Add its steps to the counts in `tests/library/integrity.test.ts`.

## Once for the batch

In the same commit: take the asanas out of `to-make.json` (`tests/roadmap.test.ts` checks it), put them into `tests/library/pose-ids.json`, give each
one-sided asana a rule in `tests/library/right-side.test.ts` and a line in "Which side is right" of references.md, correct the counts in `README.md`,
`packages/library/README.md` and references.md, and write a line in `CHANGELOG.md`. Run single test files while you work, the whole suite once at
the end. Rebase first, then run, in this order:

One test run at a time on one machine, and only the files below: several at once make each other fail.
`breath` speaks of the hold: an asana held for some breaths is `free`, a passage of one breath says which.

| Command | Took | What to check |
|---|---|---|
| `npm run -s dev -- lint` | 3 s | all sound |
| `npm run -s overlaps` | 7 s | none of your asanas |
| `npm run -s limb-order` | 2 s | nothing |
| `npm run revisions:update` | 2 s | as many added as you made |
| `npm run golden:update` | 15 s | **only "(new)" and sheets you changed.** A changed asana you did not touch is a fault: find out why |
| `npm run docs:update`, `npm run gallery` | 1 s, 5 s | look at the changed pictures in `docs/library/families` |
| `npx vitest run tests/library tests/roadmap.test.ts` | 45 s | green |
| `npx vitest run tests/edit/use-prop.test.ts tests/render/{floor-line,paint-order}.test.ts` | a minute | green. They draw every asana |
| `npm run sweep` | some minutes: only the new and changed asanas run, if the sweep was green before them | green. It draws every asana: parts that float, hide or tie in depth, an outline that is open, a muscle that is missing. A case goes into the list of known ones of its test only after looking, with the reason |
| `npx vitest run apps/studio/src/engine/search.test.ts` | seconds | green. Only when a name is new or changed: a new asana may be found before an old one |
| `npm run typecheck`, `npm run lint` | 23 s, 42 s | only at the end |
| all gates, `npm run verify` | over an hour on a busy machine | not per batch: whoever merges runs them once before landing. A batch is handed over when the rows above are green |

Then `npm run look` with all eight ids: the `pose-reviewer` agent and Astra judge the `batch-...` picture before anything is merged. Commit messages start with the ticket.
