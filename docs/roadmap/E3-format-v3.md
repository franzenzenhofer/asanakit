# E3 - Format v3, the forever contract

Goal: `.pose.yaml` and `.sheet.yaml` in format 3 are specified in writing, strict, versioned and migratable.
From v3 on, every file a teacher ever saved opens in every later version.

The object model, the remix rules and the examples are in `docs/concept/studio.md`, sections 2 and 3. This
epic implements them in the engine. Where this file and the concept differ, this file wins and says why.

Why: the file format is the product. Code can be rewritten in 2050; a teacher's sheet must still open. Today
the format is one `z.literal(2)` with no migration step, the parser silently throws away misspelled keys, and
the repo doctrine says "no backward compatibility".

Decisions taken for v3 (each one is a ticket below; reasons are in the ticket):
1. Unknown keys are errors. Keys starting with `x-` are allowed everywhere and kept untouched.
2. Every document says what it is: `kind: pose | sheet | collection`, next to `asanakit: 3`. There is no
   sequence any more: a sequence is a sheet nobody has laid out yet. Two formats for one idea would be two
   migrations for 40 years.
3. v2 files load forever through a migration chain. Surf props and `discipline` are dropped on the way, a
   v2 sequence becomes a sheet.
4. Bone directions are given in the figure's own frame and turn with the root rotation. The roll of an aimed
   bone is defined by a formula in the spec, not by what a library happens to do.
5. `physics` leaves the format (0 of 121 poses use it). Settling stays as a render option of
   `packages/physics`.
6. Annotations anchor to landmarks only. Raw picture-plane points go (they depend on the camera; 0 of 121
   poses use annotations).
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
- Files: `docs/spec/format-v3.md` (new), `tests/model/spec-coverage.test.ts` (new).
- Steps: coordinates and units; the 21 bones and the landmarks; rotation order of joint channels; the frame
  of bone directions and the roll formula (decision 4), including the exact rule at the poles; grounding;
  contact; mirroring and sides; `kind`; `extends` merge rules; `derivedFrom` and how the hash is computed;
  unknown keys and `x-`; the 13 decisions above with their reasons. The test fails when a schema field is
  missing from the spec.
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

## E3-03 Errors an AI can fix a file from
- Goal: every format error names the path, the line, the value received, the values allowed and the nearest
  valid spelling.
- Why: today `camera: Invalid input` and `figure.joints.kneecapL: Invalid key in record` say nothing usable.
  The best existing message (a bone given in both `joints` and `world`) is the model.
- Files: `src/model/errors.ts` (new), `src/model/parse.ts`, `tests/model/errors.test.ts` (new).
- Steps: line numbers from the YAML document (`parseDocument`); union errors flattened to the closest
  branch; "did you mean"; `contact-off-ground` lint names the bone and how far it is off.
- Proof: test with 12 broken files and the exact expected messages.
- Depends on: E3-02. Size: M.

## E3-04 `kind`, the version module and the migration chain
- Goal: one entry point `parseDocument(text)` takes any kind in any version and returns the kind, the v3
  document, the version it was written in and warnings, or a list of problems. A document newer than the
  code fails as a whole with "written by a newer asanakit, update"; fields are never dropped silently.
- Why: v2 documents exist in users' browsers and in share links. They must open forever.
- Files: `src/model/version.ts` (new), `src/model/migrate.ts` (new), `src/model/migrations/v2-to-v3.ts`
  (new), `src/model/parse.ts`, `tests/model/golden/v2/` (new: every yoga file of the tag
  `archive/pre-yoga-only`, plus 3 surf files), `tests/model/migrate.test.ts` (new).
- Steps: parse YAML to plain data; read `asanakit` and `kind` (v2 has no `kind`: infer from the keys);
  apply pure steps `unknown -> unknown` that never import the current schema; recurse into the inline poses
  of a sheet; validate strictly; return the document plus warnings. The drop steps from E1-02 and E1-03 move
  here. Each later ticket of this epic that changes a field adds its step to `v2-to-v3.ts`.
- Proof: every golden v2 file migrates and solves to the landmarks stored in E0-06; a surf pose migrates to
  a pose without the surf props and one warning per prop; migrating twice equals migrating once.
- Depends on: E3-02. Size: M.

## E3-05 One vocabulary module
- Goal: breath, side, drishti, recommended families, camera presets, the id pattern and the paper sizes are
  each defined once.
- Why: the breath list exists in 5 places (one lacks `hold`), the id regex in 3, families are hardcoded in
  the app, drishti is a free string with 8 non-standard spellings in the data.
- Files: `src/model/vocabulary.ts`, `src/model/schema.ts`, `src/model/sheet.ts`, `src/model/steps.ts`,
  `src/core/camera.ts`, `editor/app/editor/meta-panel.tsx`, `editor/app/sheet/step-row.tsx`,
  `src/model/migrations/v2-to-v3.ts`.
- Steps: `drishti` becomes a closed enum; the migration maps the old spellings (nasagrai to nasagra,
  padhayoragrai to padayoragra, hastagrai to hastagra, broomadhya to bhrumadhya, angustha-ma-dyai to
  angustha-madhya, nabi-chakra to nabhi, parsva, urdhva). Before the list is frozen, check the classical
  nine drishti against Pattabhi Jois, Yoga Mala, and cite the page in the spec. `family` stays a string;
  `RECOMMENDED_FAMILIES` is exported.
- Proof: `grep` finds each list once; a pose with `drishti: nasagrai` migrates; a v3 pose with an unknown
  drishti fails with the allowed values in the message.
- Depends on: E3-04. Size: M.

## E3-06 One name record
- Goal: `name` is the common English name, `sanskrit` the IAST form, `translation` the literal meaning,
  `aliases` a list. `english` no longer exists.
- Why: `name` equals `english` in 52 of 108 poses; in the others the two have no defined meaning.
- Files: `src/model/schema.ts`, `src/model/migrations/v2-to-v3.ts`, `docs/AUTHORING.md`,
  `editor/app/library/pose-detail.tsx`, `editor/app/state/library.ts` (search).
- Steps: migration: `english` equal to `name` is dropped, otherwise it becomes `translation`. Search covers
  name, sanskrit with and without diacritics, translation and aliases.
- Proof: test: no bundled pose has two equal name fields; search for "paschimottanasana" and
  "paścimottānāsana" finds the same pose.
- Depends on: E3-04. Size: S.

## E3-07 The side is data
- Goal: an asymmetric pose says `shows: left` or `shows: right`; steps label and mirror from it.
- Why: `src/model/steps.ts` calls the authored figure "left" and the mirrored one "right" for every pose,
  but several poses are authored on the right side (marichyasana-a, janu-sirsasana-a,
  utthita-hasta-padangusthasana). Printed L/R labels are wrong for part of the library, and "right side
  first" cannot be expressed.
- Files: `src/model/schema.ts`, `src/model/steps.ts`, `src/model/migrations/v2-to-v3.ts`,
  `tests/model/steps.test.ts` (new).
- Steps: a pose whose mirrored landmarks equal its own within 1e-6 is symmetric and must not have `shows`;
  lint errors when an asymmetric pose lacks it. `side: both` expands in the order given by the sheet
  (`startSide: left | right`, default right). The migration writes `shows: left`
  for every asymmetric v2 pose, because that is what v2 printed; E6-04 corrects the data.
- Proof: test: marichyasana-a with `shows: right` and `side: both` yields "R" for the authored figure.
- Depends on: E3-04. Size: M.

## E3-08 Bone directions turn with the figure
- Goal: `world` directions are in the figure's root frame, the field is named `aim`, and its roll is defined
  by the spec.
- Why: today a direction ignores `root.yaw`, pitch and roll, so "turn the whole asana" does not work, and
  all 108 poses are authored this way. The roll of an aimed bone is whatever the shortest arc of the math
  library gives; at opposite directions it depends on that library's fallback axis. After 1.0 this cannot be
  changed.
- Files: `src/core/skeleton.ts`, `src/model/schema.ts`, `src/model/migrations/v2-to-v3.ts`,
  `src/core/quat.ts`, `tests/core/skeleton.test.ts`.
- Steps: the solver applies the root rotation to aimed bones; the migration renames `world` to `aim` and,
  for a v2 pose with a non-zero root rotation, rotates each direction by the inverse so the picture is
  unchanged; implement the roll formula of the spec with an explicit fallback axis.
- Proof: golden skeletons unchanged for every bundled pose; new test: `root.yaw: 90` turns every landmark of
  tadasana by 90 degrees about the vertical axis.
- Depends on: E3-04. Size: M.

## E3-09 Remove what nobody uses and what depends on the camera
- Goal: the pose has no `physics` field, and annotation anchors are landmarks only.
- Why: decisions 5 and 6. Fewer fields to carry for 30 years.
- Files: `src/model/schema.ts`, `src/model/migrations/v2-to-v3.ts`, `src/render/annotations.ts`,
  `src/render/scene.ts`, `src/cli/commands/render.ts`, `editor/app/state/preview.ts`,
  `editor/app/editor/export-menu.tsx`.
- Steps: the migration drops `physics` with a warning when it was `settle`, and drops annotations that use
  raw points with a warning; the CLI keeps `--settle`.
- Proof: migration tests for both; `npm run verify`.
- Depends on: E3-04. Size: S.

## E3-10 A pose can state what must be true of it
- Goal: `expect` in a pose lists relations that lint checks on the solved skeleton.
- Why: lint passes all 108 poses, yet the visual review found 29 that are not the named asana, mostly
  because the defining contact is missing: Lotus without the feet on the thighs, Bound Angle with the soles
  apart, binds with the hands half a metre apart. `contact` only lists what touches the floor.
- Files: `src/model/schema.ts`, `src/anatomy/expect.ts` (new), `src/anatomy/validate.ts`,
  `tests/anatomy/expect.test.ts` (new), `docs/AUTHORING.md`.
- Steps: relation types: `touch` (two landmarks within a tolerance), `apart` (at least a distance),
  `onFloor` (landmark height near 0), `twist` (shoulder line against hip line, minimum degrees), `level`
  (two landmarks at the same height), `stacked` (one above the other). Distances are in figure heights.
  Mirroring swaps the landmarks.
- Proof: tests per relation; an `expect` of `touch: [ankleL, hipJointR]` fails on today's padmasana.
- Depends on: E3-04. Size: M.

## E3-11 Canonical form and content hash
- Goal: `contentHash(document)` returns the same `sha256:<hex>` for the same content on every machine.
- Why: needed to say "this sheet contains exactly that pose" and for the origin trail.
- Files: `src/model/canonical.ts` (new), `src/model/hash.ts` (new), `tests/model/hash.test.ts` (new).
- Steps: canonical JSON of the migrated, extends-resolved, authored document: sorted keys, defaults
  removed, numbers by the serializer's rule. Not part of the hash: `derivedFrom`, `updated`, `by`, `review`
  and `x-` keys (the hash is about content, not history). A variation and its written-out form have the same
  hash. A sheet has one hash however its poses are packed (pinned or embedded). The concept names a
  canonical JSON standard as the basis (see Sources in `docs/concept/studio.md`): read it and cite the
  sections used in the spec. Web Crypto `crypto.subtle.digest` (browser, Node 20, Workers; asynchronous).
- Proof: a committed list of hashes for 10 poses and 2 sheets is reproduced in Node and in a browser test;
  reordering keys or writing a default value does not change the hash; changing one angle does; a sheet
  packed both ways has one hash.
- Depends on: E2-12, E3-04. Size: M.

## E3-12 Variations with `extends`
- Goal: a pose can name a base pose and give only what differs.
- Why: prasarita-padottanasana A to D share legs and trunk; about 25 files could be base plus override. A
  teacher's "same pose with a block" is a variation, not a copy.
- Files: `src/model/extends.ts` (new), `src/model/schema.ts`, `src/model/parse.ts`,
  `tests/model/extends.test.ts` (new).
- Steps: `extends: { id, hash }`, one level deep: a variation of a variation extends the same base and
  carries the combined overrides; a base that itself has `extends` is an error. `applyVariation(base,
  variation)` resolves on the authored document, never on the defaulted one. Merge rules: scalars replace;
  `root` per key; `joints` and `aim` per bone, and a bone given in one removes it from the other; lists
  replace; `null` deletes. A missing base is an error that names it. `hash` pins the exact base; when the
  base found has another hash, the result carries the problem `base-changed` and the caller decides. Inside
  the bundled library `hash` may be left out: the library is published as one unit and the base is the one
  in the same bundle (this differs from the concept, which always writes the hash; it saves re-pinning 25
  files on every fix of a base pose). The base is found through the same resolver as sheets (E2-13).
- Proof: tests for override, delete, missing base, base with `extends`, changed base hash, switching a bone
  between joints and aim.
- Depends on: E3-11. Size: M.

## E3-13 The origin trail
- Goal: a pose, a sheet or a section of a sheet can carry `derivedFrom: [{ id, name, hash, by }]`, nearest
  parent first, and `fork(document, newId)` writes it.
- Why: remix is the core of the Studio concept; a teacher must see where a sheet came from, and the original
  author keeps the credit.
- Files: `src/model/schema.ts`, `src/model/fork.ts` (new), `tests/model/fork.test.ts` (new).
- Steps: `fork` puts the parent's id, content hash and name at the front of the list and keeps the older
  entries; the field never affects solving, rendering or the hash.
- Proof: test: fork of a fork has two entries in order; the recorded hash equals `contentHash(parent)`.
- Depends on: E3-11. Size: S.

## E3-14 The sheet is the one practice document
- Goal: sequences are gone; a sheet carries its steps, its print settings and every pose it uses.
- Why: decision 2 and 12. Today a sequence and a sheet are two schemas for one idea, and a sheet resolves
  pose ids from wherever the caller looks first.
- Files: `src/model/schema.ts` (sequence schema removed), `src/model/sheet.ts`, `src/model/steps.ts`,
  `src/model/migrations/v2-to-v3.ts`, `src/library/index.ts`, `src/cli/commands/render.ts` (`--sequence`
  becomes `--sheet`; the `sequence` command goes), `src/cli/commands/view.ts`, `src/cli/commands/info.ts`
  (`asanakit schema` prints the sequence schema for anything that is not `pose` today),
  `tests/model/sheet.test.ts`.
- Steps: sheet fields as in `docs/concept/studio.md`, section 2: `print: { paper, orientation, columns,
  style, show }`, `startSide`, `description`, `footer`, `updated`, `by`; section `repeat` and `derivedFrom`;
  step `count` or `seconds` (never both), `side`, `breath`, `note`, `label`, `camera`; `poses`: each entry
  is a pin `{ id, hash }` or an embedded pose, and every pose a step names must be in the list. No sheet
  includes another sheet: inserting sections copies them (E7-08), so nothing changes behind a teacher's
  back. The migration turns a v2 sequence into a sheet with default print settings.
- Proof: tests: a step naming a pose that is not in `poses` is an error; `count` together with `seconds` is
  an error; each bundled v2 sequence migrates to a sheet with the same steps.
- Depends on: E3-11. Size: M.

## E3-15 Optional teacher fields on a pose
- Goal: a pose can carry `counterposes` (ids), `cautions`, `modifications` (text plus optional prop),
  `references` (book, page or plate) and `review` (status, date, reference checked against).
- Why: the data has no place for what a teacher adds to a pose. All optional; the bundled library ships no
  `cautions` (health advice needs a qualified person).
- Files: `src/model/schema.ts`, `tests/model/pose.test.ts`, `docs/AUTHORING.md`.
- Steps: a counterpose id that does not resolve is a lint error.
- Proof: schema tests; dangling id test.
- Depends on: E3-04. Size: S.

## E3-16 The schemas are published
- Goal: `https://asanakit.franzai.com/schema/pose-v3.json`, `sheet-v3.json` and `collection-v3.json` answer
  with `application/json`, and each `$id` equals its URL.
- Why: today the `$id` points at a host that does not exist, and the Studio answers the schema path with its
  HTML page.
- Files: `src/model/schema.ts` (one URL constant), `apps/studio/public/schema/` (new, generated),
  `scripts/write-schemas.ts` (new), `tests/model/schema-files.test.ts` (new).
- Steps: the files are generated and committed; the test fails when a committed file differs from the
  generated one. A published schema file is never changed again: a format change is a new version file.
- Proof: the test; after deploy `curl -sI` on the three URLs shows `content-type: application/json`.
- Depends on: E3-14, E3-15. Size: S.

## E3-17 The library becomes v3 and the doctrine flips
- Goal: every bundled file is written in v3 by the engine's own migration and serializer, and `CLAUDE.md`
  says "old files load forever" instead of "no backward compatibility".
- Why: the bundled library is the first and largest user of the format.
- Files: `poses/` (all files, rewritten by script), `CLAUDE.md` (doctrine), `docs/AUTHORING.md`,
  `scripts/migrate-library.ts` (new).
- Steps: run migrate plus serialize over every file; `grounded: true` and other default values are no longer
  written; the four `*.seq.yaml` files become `*.sheet.yaml` with pins for their poses.
- Proof: golden skeletons and golden renders unchanged; `npx asanakit lint` clean; `git grep "asanakit: 2"
  -- poses` is empty.
- Depends on: E3-05 to E3-16, E3-20. Size: M.

## E3-18 The Studio reads through the one entry point
- Goal: drafts, saved poses, saved sheets, uploads and share links all go through `parse` with migration.
- Why: `editor/app/state/persist.ts` casts raw YAML to a pose, and `validateInput` calls the schema directly;
  both bypass migration. Links shared before v3 carry v2 YAML.
- Files: `editor/app/state/persist.ts`, `editor/app/state/doc.ts`, `editor/app/state/sheet-doc.ts`,
  `editor/app/state/collection.ts`, `editor/app/lib/share.ts`, `editor/app/ui/app-shell.tsx`,
  `tests/editor/links.test.ts` (new).
- Steps: stored v2 documents are migrated on read and written back as v3 only when the user saves; a share
  link that fails shows a readable message instead of a silent redirect.
- Proof: committed v2 share link strings (pose and sheet) still open; a v2 localStorage fixture loads.
- Depends on: E3-17. Size: M.

## E3-19 Extract a variation and compare two poses
- Goal: `extractVariation(base, pose)` returns the smallest set of overrides, and `diffPoses(a, b)` returns
  a structured list of differences.
- Why: the Studio stores "only what is different" and shows "front knee: 80 degrees bend, now 48" in its
  origin view. Neither function exists.
- Files: `src/model/extends.ts`, `src/model/diff.ts` (new), `tests/model/extends.test.ts`,
  `tests/model/diff.test.ts` (new).
- Steps: `applyVariation(base, extractVariation(base, p))` equals `p` for every pose. `diffPoses` compares
  solved joint angles, so the same position written as joint angles or as a direction is equal; each entry
  names the field or bone, the joint in plain words (E4-15), the value before and after.
- Proof: the round trip law over every pair of bundled poses in one family; diff of a pose with itself is
  empty; diff of virabhadrasana-b with a copy whose front knee is straighter names that knee only.
- Depends on: E3-12. Size: M.

## E3-20 Several documents in one file
- Goal: `readBundle(text)` and `writeBundle(documents)` handle multi-document YAML, `kind: collection` and
  the `kind: backup` header.
- Why: a shared collection and the backup of everything are one readable text file
  (`name.asanakit.yaml`), not an archive: it must open in a text editor in 2060.
- Files: `src/model/bundle.ts` (new), `src/model/schema.ts` (collection and backup kinds),
  `tests/model/bundle.test.ts` (new).
- Steps: documents are separated by `---`; one damaged document is reported with its position and the
  others are still returned; the backup header carries the date and the earlier hashes of each object.
- Proof: round trip of 200 documents; a bundle with one broken document returns 199 and one problem.
- Depends on: E3-11. Size: S.
