# E3 - Format v3

Goal: `.pose.yaml` and `.sheet.yaml` in format 3 are specified in writing, strict and versioned. The code
reads format 3 and nothing else.

**Owner's order, 2026-12-25: "no legacy!!!! no legacy fallbacks!!!"** It is the doctrine `CLAUDE.md` had from
the first day ("No backward compatibility, no frozen legacy paths. Old formats are rejected fail-fast with
a clear error"). So this epic has no migration chain, no reader for format 2, no step that drops or maps
old content. Each ticket that changes the shape of the data changes the bundled files in the same commit
(by hand or by a throwaway script that is not committed), and the golden skeletons of E0-06 prove that no
picture changed.

The object model, the remix rules and the examples are in `docs/concept/studio.md`, sections 2 and 3. This
epic implements them in the engine. Where this file and the concept differ, this file wins and says why.

Why: the file format is the product: it is what a teacher keeps and passes on. Today the parser silently
throws away misspelled keys, the format exists only as code, and several fields mean something else than
their name says.

Decisions taken for v3 (each one is a ticket below; reasons are in the ticket):
1. Unknown keys are errors. Keys starting with `x-` are allowed everywhere and kept untouched.
2. Every document says what it is: `kind: pose | sheet | collection`, next to `asanakit: 3`. There is no
   sequence any more: a sequence is a sheet nobody has laid out yet. Two formats for one idea would be two
   schemas to maintain for 40 years.
3. One format version. The reader accepts `asanakit: 3` and rejects every other version as a whole with one
   clear error. Nothing is converted, dropped or guessed.
4. Bone directions are given in the figure's own frame and turn with the root rotation. The roll of an aimed
   bone is defined by a formula in the spec, not by what a library happens to do.
5. `physics` leaves the format (0 of 121 poses use it). Settling stays as a render option of
   `packages/physics`.
6. Annotations, blocks and straps anchor to landmarks only. Raw picture-plane points go (they depend on the
   camera; 0 of 121 poses use them).
7. A pose says which side it shows: `shows: left | right`; absent means symmetric.
8. One name record: `name` (common English), `sanskrit`, `translation` (literal), `aliases`. `english` goes.
9. `drishti` is a closed list with standard spellings. `family` stays an open string with a recommended list
   exported as data, so teachers can have their own categories.
10. A pose can state what must be true of it: `expect` (this hand touches that foot, soles together, trunk
    twisted by at least N degrees). Lint checks it.
11. Variations: `extends` plus overrides, always one level deep, so reading a file needs at most one other
    document. Origin trail: `derivedFrom` with a content hash. An `id` never changes after creation.
12. A sheet names every pose it uses, either as a pin (`id` plus `hash`) or as an embedded copy. Nothing
    changes behind a teacher's back.
13. The schema `$id` lives at `https://asanakit.franzai.com/schema/`. The host `asanakit.dev` used today
    does not resolve (checked 2026-12-25: NXDOMAIN).

Read `README.md` in this folder first. Paths are written as at commit eea40ef; after E2 apply the mapping in
the README (`src/model` becomes `packages/engine/src/format`).

## E3-01 The written specification
- Goal: `docs/spec/format-v3.md` defines every field and every rule of the three document kinds, so that a
  second implementation could be written from it.
- Why: a format that exists only as code dies with the code.
- Files: `docs/spec/format-v3.md` (new), `tests/format/spec-coverage.test.ts` (new).
- Steps: coordinates and units; the 21 bones and the landmarks; rotation order of joint channels; the frame
  of bone directions and the roll formula (decision 4), including the exact rule at the poles; grounding;
  contact; mirroring and sides; `kind`; `extends` merge rules; `derivedFrom` and how the hash is computed;
  unknown keys and `x-`; the 13 decisions above with their reasons. The test fails when a schema field is
  missing from the spec. The spec describes the finished format, so the test holds a list `PENDING`: per
  ticket the fields it removes from the schema and the fields it brings. A ticket that changes a field takes
  its entry out in the same commit; the test fails on an entry that is no longer true and on a ticket that is
  committed and still listed. E3-17 took the list out, once it was empty.
- Proof: the coverage test.
- Depends on: E2-15. Size: M. All other tickets of this epic implement this document; where a ticket finds
  the spec wrong, it changes the spec in the same commit.

## E3-02 Strict schemas
- Goal: a misspelled key is an error with a path.
- Why: `upperArmL: { abducton: 90 }` parses to `{}`; `conact:`, `drishit:`, `figure.joint:`, `root.pich:`
  are accepted and thrown away. The emitted JSON Schema has no `additionalProperties: false`, so editors do
  not flag typos either.
- Files: `src/model/schema.ts`, `src/model/sheet.ts`, `tests/model/pose.test.ts`.
- Steps: failing tests for the five typos; every object becomes strict; keys starting with `x-` pass through
  unchanged at every level.
- Proof: the tests; the bundled library still loads; the JSON Schema contains `additionalProperties: false`.
- Depends on: E3-01. Size: M.
- Found in the review (2026-12-26): the JSON Schema left out every rule between two fields, so an editor called a file right that the reader refuses.
  Each rule now stands in the schema too, next to its check and made from the same table (`json-rules.ts`); `tests/property/schema.test.ts` runs the same documents through
  both. No dependency was added for it: `tests/property/json-schema.ts` checks with exactly the keywords of our schemas and refuses any other. What a schema cannot say is listed in section 14 of the spec.
- Found in the review: a text could hold a control character, which no SVG can. One schema for every text (`text.ts`) refuses it with the problem
  `character-forbidden`. The keys and values of other programs are free, because they are never drawn.
  The entry `letters` of `tests/format/content-hash-list.ts` held U+0001 and has a carriage return and a new hash now.

## E3-03 Errors an AI can fix a file from
- Goal: every format error names the path, the line, the value received, the values allowed and the nearest
  valid spelling.
- Why: today `camera: Invalid input` and `figure.joints.kneecapL: Invalid key in record` say nothing usable.
  The best existing message (a bone given in both `joints` and `aim`) is the model.
- Files: `src/model/errors.ts` (new), `src/model/parse.ts`, `tests/model/errors.test.ts` (new).
- Steps: line numbers from the YAML document (`parseDocument`); union errors flattened to the closest
  branch; "did you mean"; `contact-off-ground` lint names the bone and how far it is off.
- `FormatError.problems` is data: `problem.ts` has the codes, `problem-message.ts` the sentences, `schema-problems.ts`
  turns what the schema library finds into them. The texts are not in the schema: a field that a later ticket adds has
  its message at once, and a contradiction between two fields needs a code and a sentence of its own.
- `contact-off-ground` names the contact point and its height since E4-15; nothing was left to do for it here.
- Proof: test with 12 broken files and the exact expected messages.
- Depends on: E3-02. Size: M.

## E3-04 `kind` and the one format version
- Goal: one entry point `parseDocument(text, name)` takes a document in format 3 and returns it, with its `kind`,
  or throws a `FormatError` with the name and the list of problems. A document in any other format version fails as a whole
  with one clear error; nothing is converted, dropped or guessed.
- Why: the owner's order and the doctrine of this repo: no legacy, no fallbacks. One reader for one format is
  the smallest thing to maintain for decades.
- Files: `src/model/version.ts` (new: the one constant for the format version), `src/model/parse.ts`,
  `src/model/schema.ts`, `poses/` (every file: `asanakit: 3` and `kind`), the inline fixtures in `tests/`,
  `src/model/yaml-rules.ts` (new: what YAML can do and a document must not), `tests/model/version.test.ts` and
  `yaml-rules.test.ts` (new).
- Steps: parse YAML to plain data, with anchors, aliases, explicit tags and merge keys as errors; read
  `asanakit` and `kind`; validate strictly against the schema of that kind; recurse into the inline poses of a
  sheet, which may leave out `asanakit` and `kind`. The bundled files are changed in this commit (two lines
  per file, by a throwaway script that is not committed). From here to E3-17 "format 3" is the shape the
  current commit defines: every later ticket of this epic that changes a field changes the bundled files in
  the same commit.
- Found in E3-02: a key named `__proto__` is still dropped without a word, because the schema library takes it out
  before any check sees it. The keys are read from the YAML document here, so refuse it here.
- Until its ticket: `collection` is refused like any unknown
  kind, and several documents in one text are an error (until E3-20).
- Done before E3-03, which adds line numbers and "did you mean" to this one entry point. What the YAML library lets
  pass without a word is checked in `yaml-rules.ts`.
- Proof: tests: a document with `asanakit: 2` fails with "this file is format 2, this asanakit reads format
  3"; a document without `kind` fails with the allowed kinds; `git grep -n "asanakit: 2" -- poses` is empty;
  golden skeletons unchanged.
- Depends on: E3-02. Size: M.

## E3-05 One vocabulary module
- Goal: breath, side, drishti, recommended families, camera presets, the id pattern and the paper sizes are
  each defined once.
- Why: the breath list exists in 5 places (one lacks `hold`), the id regex in 3, families are hardcoded in
  the app, drishti is a free string with 6 non-standard spellings in the data.
- Files: `src/model/vocabulary.ts`, `src/model/schema.ts`, `src/model/sheet.ts`, `src/model/steps.ts`,
  `src/core/camera.ts`, `editor/app/editor/meta-panel.tsx`, `editor/app/sheet/step-options.ts`,
  `poses/` (the drishti spellings).
- Steps: `drishti` becomes a closed enum; the bundled poses are corrected to the standard spellings in the
  same commit (8 values in use, 6 of them respelled: nasagrai to nasagra, padhayoragrai to padayoragra,
  hastagrai to hastagra, broomadhya to bhrumadhya, angustha-ma-dyai to angustha-madhya, nabi-chakra to nabhi;
  parsva and urdhva stay). The classical nine are eight ids, because `parsva` is both far right and far left.
  Yoga Mala has no list of the nine (checked in the text of the 2010 edition), so the spec cites
  https://ashtanga.yoga/primary-series-outline for it.
  `family` stays a string; `RECOMMENDED_FAMILIES` is exported.
- Proof: `grep` finds each list once; a pose with `drishti: nasagrai` fails with the allowed values and the
  nearest spelling in the message.
- Depends on: E3-04. Size: M.

## E3-06 One name record
- Goal: `name` is the common English name, `sanskrit` the IAST form, `translation` the literal meaning,
  `aliases` a list. `english` no longer exists.
- Why: `name` equals `english` in 52 of 108 poses; in the others the two have no defined meaning.
- Files: `src/model/schema.ts`, `poses/` (all files), `docs/AUTHORING.md`,
  `editor/app/library/pose-detail.tsx`, `editor/app/state/library.ts` (search).
- Steps: in the bundled files `english` equal to `name` is removed. Otherwise it becomes `translation` if it is
  the literal meaning, one of the `aliases` if it is another name in use, and goes if it is neither
  (throwaway script, same commit). Search covers name, sanskrit with and without diacritics, translation and
  aliases.
- Proof: test: no bundled pose has two equal name fields; a pose with `english` fails as an unknown key;
  search for "paschimottanasana" and "paścimottānāsana" finds the same pose.
- Depends on: E3-04. Size: S.

## E3-07 The side is data
- Goal: an asymmetric pose says `shows: left` or `shows: right`; steps label and mirror from it.
- Why: `src/model/steps.ts` calls the authored figure "left" and the mirrored one "right" for every pose,
  but several poses are authored on the right side (marichyasana-a, janu-sirsasana-a,
  utthita-hasta-padangusthasana). Printed L/R labels are wrong for part of the library, and "right side
  first" cannot be expressed.
- Files: `src/model/schema.ts`, `src/model/steps.ts`, `poses/` (the asymmetric poses),
  `tests/model/steps.test.ts` (new).
- Steps: a pose whose mirrored landmarks equal its own within 1e-6 is symmetric and must not have `shows`;
  lint errors when an asymmetric pose lacks it. Compare with `yaw` 0, `position` 0 and `grounded` false, or a
  symmetric figure that is turned in the room would count as asymmetric. The flag `figure.mirror` leaves the
  format (0 of 108 poses use it): with it, `contact` and `expect` could mean the figure before or after
  mirroring. `mirrorPose` writes the mirrored document instead, by the table in section 5 of the spec: here
  `figure` with the trunk bones in `joints`, and `shows`; the rest came with E3-10 (`expect`)
  and E4-07 (`contact`, annotations and props). A step with a side whose pose has no `shows` is an error.
  `side: both` expands in the order given by the sheet
  (`startSide: left | right`, default right; the field comes with this ticket). A sequence has no such field and starts
  with the right side. The bundled asymmetric poses get `shows: left` in this commit,
  because that is what was printed so far; E6-04 corrects the data.
- Proof: test: marichyasana-a with `shows: right` and `side: both` yields "R" for the authored figure.
- Depends on: E3-04. Size: M.

## E3-08 Bone directions turn with the figure
- Goal: `world` directions are in the figure's root frame, the field is named `aim`, and its roll is defined
  by the spec.
- Why: today a direction ignores `root.yaw`, pitch and roll, so "turn the whole asana" does not work, and
  all 108 poses are authored this way. The roll of an aimed bone is whatever the shortest arc of the math
  library gives; at opposite directions it depends on an axis that library happens to pick. After 1.0 this
  cannot be changed.
- Files: `src/core/skeleton.ts`, `src/core/aim.ts` (new: the formula), `src/model/schema.ts`, `poses/` (all
  files), `src/core/quat.ts`, `src/edit/solved.ts`, `src/model/pose.ts`, `tests/core/skeleton.test.ts`,
  `docs/AUTHORING.md`.
- Steps: the solver applies the root rotation to aimed bones; in the bundled files `world` is renamed `aim`
  and, for a pose with a non-zero root rotation, each direction is rotated by the inverse so the picture is
  unchanged (throwaway script, same commit); implement the roll formula of the spec, section 4.2. It needs no
  shortest arc, so `rotationTo` leaves the solver. The key `world` no longer exists. `twist` of an aimed bone
  gets the sign it has in `joints` (positive is external rotation); today it is right-handed about the
  direction, which is the opposite on the left arm. With that `mirrorPose` and `mirrorAction` leave the twist of an
  aimed limb as it is (spec, section 5); until then they turn it round on every aimed bone. The descriptions of `root.roll` in `src/model/schema.ts`
  and `src/core/quat.ts` are wrong: positive lifts the left side.
- How the bundled files keep their picture (1,612 directions in 108 poses). For most
  bones the new roll is today's. Where it is not, the script writes the difference as `twist` on a
  bone whose roll the solver, the face or lint reads: the head (its face is drawn), a bone with a child that is not aimed
  itself, and the thigh or upper arm whose knee or elbow lint would else call bent the wrong way (thighL of
  agnistambhasana, upperArmR of parivrtta-janu-sirsasana). That is 45 twists in 25 files, and it replaces the
  twists there now. With them no landmark moves by more than 2.1e-8, which is the single precision of the old
  `rotationTo`. Without them 16 poses would move.
- Since E5-04 the muscles read the roll of the limbs, and the heels and thumbs of the keypoint export and the foot
  capsules of physics always did. So the other bones take the new roll where it is right, and a twist in whole degrees
  where it is not: the front of a bent thigh and shin faces the way the knee points, within 45 degrees; the legs of a
  headstand face the way the pelvis does; a straight arm out to the side keeps the deltoid on top, as `abduct` lifts it (the
  formula turns its palm up); a forearm stays in its range and the hand goes with it; a sole is not turned
  further from the right way than it was; the straight legs of the four prasarita poses keep their front in front.
  That is 191 twists in 40 files altogether.
- Turned directions are written with four decimals (97 of the 1,612 lines need any). No landmark moves by more than 4.5e-7;
  with three decimals 34 golden skeletons would leave their tolerance of 1e-6.
- The golden pictures were written anew, because the wander of the pen is a hash of rounded coordinates. The control:
  the old solver with nothing but `rotationTo` in double precision changes 777 of the stored hashes, and this solver
  with unrounded directions changes none against it. Marks at truly equal depth were painted in the order of the last
  digit; now everything within 1e-5 statures is one depth and the name of the mark decides.
- No bundled direction is closer than 22 degrees to a singular direction.
- Measured in E2-11: `rotationTo` ignores the last 0.08 degrees before the rest direction and before its
  opposite. A bone 0.05 degrees from rest cannot be aimed there; an arm lands 0.0003 statures away. And an arm
  raised with azimuth 0 turns half around its own length between elevation 89 and 90. The roll formula must
  have neither.
- Proof: golden skeletons unchanged for every bundled pose; new test: `root.yaw: 90` turns every landmark of
  tadasana by 90 degrees about the vertical axis; a pose with `world` fails as an unknown key.
- Depends on: E3-04. Size: M.

## E3-09 Remove what nobody uses and what depends on the camera
- Goal: the pose has no `physics` field, and the anchors of annotations, blocks and straps are landmarks only.
- Why: decisions 5 and 6. Fewer fields to carry for 30 years.
- Files: `src/model/schema.ts`, `src/render/annotations.ts`, `src/render/props.ts`, `src/render/scene.ts`,
  `src/cli/solve.ts`, `editor/app/state/preview.ts`, `editor/app/state/library.ts`,
  `editor/app/state/serialize.ts`, `editor/app/library/pose-detail.tsx`, `editor/app/editor/export-menu.tsx`.
- Steps: both leave the schema. No bundled pose uses either, so no file changes. A document that has them is
  rejected with the path of the key. The CLI keeps `--settle`.
- Proof: tests: a pose with `physics` and an annotation with a raw point each fail with the path; `npm run
  verify`.
- Depends on: E3-04. Size: S.

## E3-10 A pose can state what must be true of it
- Goal: `expect` in a pose lists relations that lint checks on the solved skeleton.
- Why: lint passes all 108 poses, yet the visual review found 29 that are not the named asana, mostly
  because the defining contact is missing: Lotus without the feet on the thighs, Bound Angle with the soles
  apart, binds with the hands half a metre apart. `contact` only lists what touches the floor.
- Files: in `packages/engine/src`: `format/relations.ts` (new, the limits), `format/expect.ts` (new, the schema),
  `format/mirror.ts`, `anatomy/expect.ts` and `anatomy/expect-message.ts` (new), `anatomy/validate.ts`,
  `anatomy/ground.ts`, each with its test beside it; `tests/library/expect.test.ts` (new); `docs/AUTHORING.md`.
- Steps: relation types: `touch` (two landmarks within a tolerance), `apart` (at least a distance),
  `onFloor` (landmark height near 0), `twist` (shoulder line against hip line, minimum degrees), `level`
  (two landmarks at the same height), `stacked` (one above the other). Distances are in figure heights.
  Mirroring swaps the landmarks and negates `twist`, which has a sign: positive is a turn to the figure's
  left. Fields, limits and the angle of `twist` are in section 8 of the spec. The tolerance of `contact` gets
  multiplied by `scale` like the others. Measured in E6-01: in a correct Lotus the toe is 0.10 to 0.11 and the ankle
  0.12 to 0.14 from the opposite hip joint (today: 0.19 both), because the foot lies on the thigh and not in
  the joint. So a `touch` can carry its own tolerance.
- Added by the lead on 2026-12-25, because the first drafts of claims for all poses (E6-06) could not say them, and they
  are what separates many asanas: `offFloor` (a landmark at least `atLeast` above the floor: hips in Malasana, feet in
  Bakasana), `straight` and `bent` (a knee or elbow, in degrees; mirroring swaps the side; a distance between the ends
  of a leg bent by 33 degrees is only 0.02 shorter), and `faces: up` or `down` (the front of the trunk:
  `supta-matsyendrasana` and `supta-padangusthasana` lie on their front today). Definitions and limits are in section 8.
- Left out on purpose: contact with a prop, points along a bone, which limb is on top, inside or outside, a greatest
  twist, "one of two".
- `mirrorPose` mirrors `expect`. `contact`, props and annotations came with E4-07.
- Proof: tests per relation, true and false and mirrored; an `expect` of `touch: [ankleL, hipJointR]` fails on today's padmasana.
- Depends on: E3-04. Size: M.

## E3-11 Canonical form and content hash
- Goal: `contentHash(document)` returns the same `sha256:<hex>` for the same content on every machine.
- Why: needed to say "this sheet contains exactly that pose" and for the origin trail.
- Files: `packages/engine/src/format/canonical-json.ts`, `canonical.ts` and `content-hash.ts` (new) with their tests,
  `tests/format/content-hash.test.ts` and `content-hash-list.ts` (new).
- Steps: canonical JSON (RFC 8785) of the extends-resolved, authored document: sorted keys, defaults
  removed, numbers by the serializer's rule, strings in Unicode form NFC, joint values as `flex`, `abduct` and
  `twist`, so that `extend: 10` and `flex: -10` are one content. The exact steps and two test vectors are in
  section 12 of the spec. Not part of the hash: `derivedFrom`, `updated`, `by`, `review`
  and `x-` keys (the hash is about content, not history). A variation and its written-out form have the same
  hash. A sheet has one hash however its poses are packed (pinned or embedded). The concept names a
  canonical JSON standard as the basis (see Sources in `docs/concept/studio.md`): read it and cite the
  sections used in the spec. Web Crypto `crypto.subtle.digest` (browser, Node 20, Workers; asynchronous).
- A pose with `extends` has no hash before it is resolved (E3-12), and asking for one is an error.
- Proof: a committed list of hashes for 10 poses and 2 sheets is reproduced in Node by a test, and once by hand in
  Chrome, in a page and in a Worker, and in the runtime of Cloudflare Workers (CI has no browser). The documents of the list are made for it, because the
  bundled poses change in E6. Reordering keys or writing a default value does not change the hash; changing one angle does; a sheet
  packed both ways has one hash.
  `shinL: 60`, `{ flex: 60 }` and `{ extend: -60 }` have one hash, and so have a joint of 0.000000001 and a joint that is
  left out. `samePose` (`sheet/same-pose.ts`) then compares canonical forms and loses its own rules.
- Depends on: E2-12, E3-04. Size: M.
- Found in the review (2026-12-26): the hash is made of rounded numbers and the figure was not, so writing a pose could move a wrist by 0.2 under the same hash.
  Reading rounds now (`rounded.ts`), and hash, file and figure agree. Raising the precision or hashing the full number would only move the
  border. No golden, revision or hash of a bundled document changed. A pose on the way between two others (`interpolatePose`) is rounded too.

## E3-12 Variations with `extends`
- Goal: a pose can name a base pose and give only what differs.
- Why: prasarita-padottanasana A to D share legs and trunk; about 25 files could be base plus override. A
  teacher's "same pose with a block" is a variation, not a copy.
- Files: `packages/engine/src/format/variation.ts` (the schema), `apply-variation.ts`, `hash.ts`, `history.ts` and
  `json-schema.ts` (new), `parse.ts`, `serialize.ts`; `packages/engine/src/sheet/variation.ts` (new) and `resolve.ts`;
  `packages/engine/src/library/build-library.ts`; `packages/cli/src/load.ts` and `resolve.ts`.
- Steps: `extends: { id, hash }`, one level deep: a variation of a variation extends the same base and
  carries the combined overrides; a base that itself has `extends` is an error. `applyVariation(base,
  variation)` resolves on the authored document, never on the defaulted one. Merge rules: scalars replace;
  `root` and `muscles` per key; `joints` and `aim` per bone, and a bone given in one removes it from the
  other; lists replace; `null` deletes. Never taken from the base: `derivedFrom`, `updated`, `by`, `review`
  and `x-` keys. A missing base is an error that names it. `hash` pins the exact base; when nobody
  has the base with this hash, that is the error `base-changed` (since the review of E10-05; before, the caller decided). Inside
  the bundled library `hash` may be left out: the library is published as one unit and the base is the one
  in the same bundle (this differs from the concept, which always writes the hash; it saves re-pinning 25
  files on every fix of a base pose). The base is found through the same resolver as sheets (E2-13).
- Decided here: a variation has a type of its own, `VariationSpec`. `parseAnyPose` and `parseDocument` read it as written;
  `parsePose`, `parseAuthoredPose`, `completePose`, `mirrorPose` and `contentHash` take whole poses and refuse it. The border
  is `sheet/variation.ts`: `resolveVariation` gives the whole pose, and behind it everybody has a `PoseSpec`.
- `buildLibrary` and `buildWholeLibrary` answer at once and a hash does not, so they resolve variations but compare no hash.
  `readLibrary` does both and is what reads a folder (`--lib`); a test asks it about the bundled files.
- A variation outside a library without `hash` is an error that tells the hash. In the CLI a changed base is a line on
  stderr beside the result; for `loadPoseFile` and a folder it is an error.
- Proof: tests for override, delete, missing base, base with `extends`, changed base hash, switching a bone
  between joints and aim; a variation and its written-out form have one `contentHash`.
- Depends on: E3-11. Size: M.
- Found in the review (2026-12-26): `readLibrary` put sheets and variations together by the id and compared the hashes afterwards, so a sheet could be drawn with a base
  other than the one it names. There is one way to look a pose up now (`sheet/look-up.ts`), and a hash decides in it. `buildLibrary` refuses a hash
  (`hash-not-compared`), because it cannot compare one.

## E3-13 The origin trail
- Goal: a pose, a sheet or a section of a sheet can carry `derivedFrom: [{ id, name, hash, by }]`, nearest
  parent first, and `fork(document, newId)` writes it.
- Why: remix is the core of the Studio concept; a teacher must see where a sheet came from, and the original
  author keeps the credit.
- Files: `packages/engine/src/format/origin.ts` (the field), `id.ts` and `fork.ts` (new), `schema.ts`, `sheet.ts`,
  `mirror.ts` and `history.ts`; `fork.test.ts` beside them and `packages/engine/src/sheet/origin.test.ts` (new).
- Steps: `fork` puts the parent's id, content hash, name and `by` at the front of the list and keeps the older
  entries; the field never affects solving, rendering or the hash.
- Decided here: `fork` is asynchronous, because the hash is. The copy loses `by`, `updated` and `review`, which speak of the
  parent, and keeps everything else (spec, section 10). A variation has a function of its own, to which the
  caller brings the base, `forkVariation(variation, newId, base)`: the engine computes the hash of the whole pose itself, refuses a base that has changed,
  and writes the hash of the base into `extends`. The engine sets no date. The trail of a section is written by E7-08.
- Proof: test: fork of a fork has two entries in order; the recorded hash equals `contentHash(parent)`; every edit of a sheet
  keeps the trails of the sheet, its sections and its poses.
- Depends on: E3-11, E3-12. Size: S.

## E3-14 The sheet is the one practice document
- Goal: sequences are gone; a sheet carries its steps, its print settings and every pose it uses.
- Why: decision 2 and 12. Today a sequence and a sheet are two schemas for one idea, and a sheet resolves
  pose ids from wherever the caller looks first.
- Files: `packages/engine/src/format/sheet.ts` (the schema), `steps.ts`, `strict.ts` and `schema-walk.ts`;
  `packages/engine/src/sheet/resolve-sheet.ts` (new), `resolve.ts`, `place-pose.ts` (was `bundle.ts`), `step-problems.ts` and
  `counterposes.ts`; `packages/engine/src/library/build-library.ts` and `listing.ts`; `packages/library/poses/yoga/sheets/` and
  `ashtanga/primary.sheet.yaml`; `packages/cli/src/` (`--sheet`, `asanakit schema <kind>`); `apps/studio/app/state/sheet-doc.ts`;
  `apps/studio/src/engine/documents.ts`.
- Steps: sheet fields as in `docs/concept/studio.md`, section 2: `print: { paper, orientation, columns,
  style, show }`, `startSide` (there since E3-07), `description`, `footer`, `updated`, `by`; section `repeat` (`derivedFrom` is there since E3-13);
  step `count` or `seconds` (never both), `side`, `breath`, `note`, `label`, `camera`; `poses`: each entry
  is a pin `{ id, hash }` or an embedded pose, whole or a variation, and every pose a step names must be in the list. The
  field `header` goes, because the name is printed there. `tradition` of a sequence has no field in a sheet: what it
  says moves into `description`. `jsonSchema` knows the kinds `pose` and `sheet`.
  No sheet includes another sheet: inserting sections copies them (E7-08), so nothing changes behind a
  teacher's back. The code no longer knows a document called sequence.
- Decided here: a pin may leave out its hash when sheet and pose are in one library, as a base may in `extends`. The bundled
  sheets do, so a pose repaired in E6 changes no sheet. It is one code path: a step finds its pose in the list `poses` and
  nowhere else, and only what an entry without a hash means is asked of the library the sheet itself is in. Outside of a
  library such an entry is the error `pose-not-pinned`, which tells the hash.
- `resolveSheet(sheet, library)` is the border: behind it a sheet carries every pose whole, and `layoutSheet`,
  `expandSheet` and the Studio ask nobody else. A missing or changed pose or base is an error that lists all of them.
  The base of an embedded variation may stand in the same list. `packSheet` with `pins` (E7-09) is the way back, for a link that has to be short.
- `buildLibrary` resolves its sheets by id and at once, `readLibrary` compares the hashes that are written as well.
  `BuiltLibrary` has `sheets`, whole, and `sheetsAsWritten`.
- `validate` finds a step whose pose is not in the list, because the format says it now. That a pin leads to a pose
  is asked when the sheet is drawn, or when its folder is read as a library.
- `count` has no default that reading fills in, or a step with `seconds` would have both; 1 is the meaning of leaving it out.
- `repeat`, `seconds` and `note` are read and kept; printing them is E7-02. The `camera` of a step already counts.
- The bundled sheets in steps before and after: ashtanga-primary 50, hatha-beginner 18, surya-namaskara-a 11,
  surya-namaskara-b 14. On paper only the line under the name changed, on three of the four: it now says the tradition, and
  still fits the page. The description of ashtanga-primary said it already.
- Proof: tests: a step naming a pose that is not in `poses` is an error with its line; `count` together with `seconds` is
  an error; the four bundled sheets load and draw; an embedded variation finds its base by hash.
- Depends on: E3-11. Size: M.

## E3-15 Optional teacher fields on a pose
- Goal: a pose can carry `counterposes` (ids), `cautions`, `modifications` (text plus optional prop),
  `references` (`book`, `page`, `plate`) and `review` (`status`: `draft` or `reviewed`, `date`, `reference`
  checked against), and like a sheet `updated` (date of the last change) and `by` (who made it).
- Why: the data has no place for what a teacher adds to a pose. All optional; the bundled library ships no
  `cautions` (health advice needs a qualified person).
- Files: `packages/engine/src/format/schema.ts`, `teacher.ts` and `date.ts` (new), `teacher.test.ts` (new),
  `packages/engine/src/library/counterposes.ts` (new), `packages/cli/src/reports.ts` and `resolve.ts`, `docs/AUTHORING.md`.
- Steps: `date` and `reference` must be given when the status is `reviewed`. A date is a day that exists. A counterpose id
  that does not resolve is a lint error.
- Decided here: one function, `counterposeProblems`, checks the ids for the build of a library and for `asanakit lint`. A pose
  file from outside is looked up in the library in use, so `lint` takes `--lib` beside files too, and among the poses of
  the same call. Such a pose can still be drawn, so `buildLibrary` keeps it and reports the problem.
- Proof: schema tests; dangling id test in the engine and through the CLI.
- Depends on: E3-04. Size: S.

## E3-16 The schemas are published
- Goal: `https://asanakit.franzai.com/schema/pose-v3.json`, `sheet-v3.json`, `collection-v3.json` and `backup-v3.json`
  answer with `application/json`, and each `$id` equals its URL.
- Why: today the `$id` points at a host that does not exist, and the Studio answers the schema path with its
  HTML page.
- Files: `packages/engine/src/format/json-schema.ts` (the one URL constant), `apps/studio/public/schema/` (new: the four
  generated files and a `404.html`), `scripts/write-schemas.ts` (new, `npm run schema:update`),
  `tests/format/schema-files.test.ts` (new), `apps/studio/vite.config.ts` (the service worker leaves `/schema/`
  alone), `apps/studio/vite.next.config.ts` (the same public folder), `apps/studio/tests/build.test.ts` and
  `next.test.ts`.
- Steps: the files are generated and committed; the test fails when a committed file differs from the
  generated one. A published schema file is never changed again: a format change is a new version file. It counts as
  published from the first release that carries it (E10-05), not from a deploy; until then tickets still add to format 3.
- Hosting: Cloudflare Pages answers an unknown path with the app's page and 200, unless a `404.html` lies in the
  folder of the path or above it (https://developers.cloudflare.com/pages/configuration/serving-pages/). The one in
  `schema/` makes an unknown path there a 404 and leaves the rest of the site as it is.
- Proof: the test; after deploy `curl -sI` on the four URLs shows `content-type: application/json`.
- Depends on: E3-14, E3-15. Size: S.

## E3-17 The library is canonical format 3
- Goal: every bundled file is written by the engine's own serializer in canonical form, the format is
  declared complete, and `CLAUDE.md` states the doctrine in one place.
- Why: the bundled library is the first and largest user of the format.
- Files: `packages/library/poses/` (all files, rewritten by the serializer), `packages/engine/src/format/schema.ts` and
  `yaml-text.ts` with their tests, `tests/library/canonical.test.ts` (new), `tests/format/spec-coverage.test.ts`,
  `tests/format/content-hash-list.ts`, `apps/studio/public/schema/` (generated), `CLAUDE.md` (doctrine),
  `docs/AUTHORING.md`, `docs/spec/format-v3.md`.
- Steps: run parse plus serialize over every file (a throwaway script, not committed); `grounded: true` and
  other default values are no longer written. The bundled sheets already name their poses in `poses`; whether they say the
  hashes too is a matter of data and not of code, and only makes sense once E6 has stopped changing the poses (E3-14). `CLAUDE.md` keeps "no
  backward compatibility, no legacy paths" and adds: one format version; the reader rejects every other
  version as a whole; when the format changes, the bundled files change in the same commit and no code for
  the old shape stays.
- Decided: **`elevation` of a bone in `aim` has no default any more, it must be given.** A bone aimed level and straight ahead was
  all defaults and came out as `handL: {}`. A reader could not tell that from a forgotten number, or from a bone that is
  left out, which follows its parent. Now it is `handL: { elevation: 0 }`, and `{}` or `{ azimuth: 90 }` is an error that says
  what is missing. Rejected: only the writer adds the elevation. Then file and hash would need two rules for what is left out, and
  `{}` would stay a second spelling. `azimuth` and `twist` keep their default 0: they are written when they do something.
  The price: the `contentHash` of every pose with a level bone in `aim` is a new one, and of every sheet with such a pose.
- Decided: a claim in `expect` is one line, like a bone and a step. On two lines the limit reads like a claim of its own.
- Decided: the list `PENDING` in `tests/format/spec-coverage.test.ts` was empty and is gone with its machinery. The format is complete, so
  spec and schemas change together from now on.
- The one comment in the library (`matsyasana.pose.yaml`: the ribcage carries the arch) needs no field: `docs/AUTHORING.md` says it for all
  backbends, and the description of the pose says that the chest arches high.
- Proof: golden skeletons and golden renders unchanged; `asanakit lint` as clean as before; serialize of parse of
  every bundled file equals the file (`tests/library/canonical.test.ts`); `git grep -n -i "migrat" -- 'packages/*/src'` finds nothing.
- Depends on: E3-05 to E3-16, E3-20. Size: M.
- Found in the review (2026-12-26): a key of more than 1,024 characters could be read and not written. The writer puts a question mark before it.

## E3-18 The Studio reads through the one entry point
- Goal: whatever text the deployed app reads (drafts, saved poses, saved sheets, uploads, pasted text, share links) goes the
  engine's one way from a text to a document. What is no document of the present format gives one readable message, and the
  stored text stays untouched.
- Why: a link that could not be opened ended on the library page, with the reason in the console only. Uploads showed the
  list of the engine, and stored work of an earlier format was "could not be read", like a damaged one.
- Already true when the ticket was worked on: `persist.ts` casts nothing any more and `validateInput` is gone: earlier
  tickets of E2 and E3 did that. All reading goes through `parsePose` and `parseSheet`, or their `parseAuthored...` forms.
  They stand on the same reader as `parseDocument`. The app keeps them, because `parsePose` also refuses a variation, which
  this app cannot show, and the authored forms leave out the defaults, which an editor must not store.
- Files (the app is `apps/studio/app` since E2): `state/unopened.ts` (new: the reasons and all the words),
  `lib/open-document.ts` (new: links, files, pasted text), `ui/shared-page.tsx` (new), `ui/app-shell.tsx`,
  `ui/storage-notices.tsx`, `state/storage-notice.ts`, `state/persist.ts`, `state/collection.ts`, `state/quarantine.ts` (a
  comment), `lib/backup.ts`, `sheet/backup-section.tsx`, `sheet/sheet-menu.tsx`, `sheet/sheet-builder-page.tsx`,
  `editor/export-menu.tsx`, `styles/components.css`. Tests: `lib/open-document.test.ts` (new), `state/quarantine.test.ts`,
  `state/persist.test.ts`.
- Steps: no legacy: nothing that is not format 3 is converted. There are four reasons, each with one message: made with an
  earlier asanakit, made with a newer one, library poses that have changed since, and damaged. A link that cannot be opened
  stays on its own page and says so there.
- Stored work: E0-12 moved unreadable text to `<key>.quarantine` as soon as the app opened. Now opening the app writes
  nothing. The text moves, unchanged, only when something else is about to be written in its place, and a backup has it
  either way.
- Proof: tests: a format 3 link (pose and sheet) opens; a link and a stored document in format 2, a broken text and a changed
  pin each show the message and nothing is written.
- Depends on: E3-14. E3-17 only rewrites the bundled files. Size: M.

## E3-19 Extract a variation and compare two poses
- Goal: `extractVariation(base, pose)` returns the smallest set of overrides, and `diffPoses(a, b)` returns
  a structured list of differences.
- Why: the Studio stores "only what is different" and shows "front knee: 80 degrees bend, now 48" in its
  origin view. Neither function exists.
- Files: in `packages/engine/src`: `format/extract-variation.ts` and `edit/diff.ts` (new) with their tests,
  `format/apply-variation.ts`, `format/canonical.ts`, `format/history.ts`, `edit/solved.ts`, `anatomy/decompose.ts`;
  `tests/format/extract-variation.test.ts` and `tests/edit/diff.test.ts` (new). The diff is in `edit` and not in `format`,
  because it needs solved joint angles and `format` may import only `core`.
- Steps: `applyVariation(base, extractVariation(base, p))` has the content of `p` for every pose, with the history and the
  `x-` keys of `p`. `diffPoses` compares solved joint angles, so the same position written as joint angles or as a
  direction is equal; each entry names the field, or the bone and its movement, and the value before and after.
- Decided here: equal means equal for `contentHash`, so `shinL: { flex: 60 }` for `shinL: 60` is no override. Every whole pose
  can be said as a variation; a pose that has `extends` itself is refused. The result has no `hash` in `extends`, because
  a hash cannot be had at once: outside a library the caller adds `contentHash(base)`.
- An entry of `diffPoses` has a `type`: `field`, `turn` (yaw, pitch and roll of the root together) or `joint` with `bone` and
  `channel`. It holds these ids and no words: `jointName(bone, channel)` and `ROM[bone][channel].plain`, both of E4-15, give them.
  `id` and `name` are content, as for the hash, so two poses with two ids differ in the field `id`.
- Two turns up to 0.1 degrees apart are the same. `after` is told from `before`: an arm that goes from 170 to 187 overhead is
  one entry with 187, where `nearestJointAngles` alone would jump to 7 of flexion, 180 of abduction and 180 of twist.
- A bone in `aim` keeps its direction when its parent moves, so its joint does bend and is listed. The front knee of
  virabhadrasana-b is named alone when the foot goes along with the shin, that is, when the foot is given by its joint.
- Proof: the round trip law over every ordered pair of bundled poses in one family; without any one override the law
  breaks; diff of a pose with itself is empty; diff of virabhadrasana-b with a copy whose front knee is straighter names that
  knee only; no difference between `joints` and `aim` for one position; mirrored poses have the mirrored differences.
- Depends on: E3-12. Size: M.

## E3-20 Several documents in one file
- Goal: `readBundle(text)` and `writeBundle(documents)` handle multi-document YAML, `kind: collection` and
  the `kind: backup` header.
- Why: a shared collection and the backup of everything are one readable text file
  (`name.asanakit.yaml`), not an archive: it must open in a text editor in 2060.
- Files: in `packages/engine/src/format`: `bundle.ts`, `bundle-list.ts`, `bundle-hash.ts`, `collection.ts`, `document-kinds.ts`,
  `read-text.ts` (new; the last one out of `parse.ts`), `bundle.test.ts` (new), and the schemas, problems and the serializer;
  `packages/cli/src/reports.ts` (`validate`), `apps/studio/src/engine/documents.ts` (it goes on taking poses and sheets only).
- Steps: documents are separated by `---`; one damaged document is reported with its position and the
  others are still returned; a header, `collection` or `backup`, is only allowed as the first document, but a backup may hold
  collections. A collection lists its `items` (kind, id, optional hash).
- Changed here: the backup header has the `date` and `items` (kind, id, `hash`, `earlier`: the hashes the object had before) and no
  separate list `earlier`. A variation outlives its base (E9-03), so the base has to be in the file in its old version, and may have the
  id of an object in the list. `items` says what belongs to somebody; everything else only came along and must be named by
  a hash. One rule serves both headers, and half a download is noticed.
- Decided here: `readBundle` is asynchronous, because only hashes tell two versions of one id apart, and it never throws for what
  is in the text: it returns `header`, `documents`, `carried` (what only came along, by hash) and `problems`. The text is cut at the lines `---` before
  YAML reads it: the YAML library reads on to the next quote when one is missing and loses the documents in between.
- `writeBundle` puts the documents in the order given and refuses only a header in the wrong place. Which bases are needed knows who has their
  texts; reading the text back tells what is missing.
- `asanakit validate` checks a file with several documents. A library folder does not read such files.
- Found here: an escape such as `"\ud800"` was read and then had no hash. It is refused now like other YAML that no file may have.
- Proof: round trip of 200 documents; a bundle with one broken document returns 199 and one problem.
- Found in the review (2026-12-26), all in `bundle.ts` and `bundle-list.ts`: a listed hash that nobody can compare passed without a word; a hash in a comment of a damaged
  document hid a pose; a first document of version `"2"` in quotes did not refuse the file, and a pose of format 2 inside the first sheet did; a line `...` passed.
- Depends on: E3-11, E3-14. Size: M.
