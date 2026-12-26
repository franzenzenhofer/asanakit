# E10 - Release 1.0

Goal: asanakit 1.0 is published, documented and repeatable: the packages on npm, the Studio live, the format
frozen under its promise.

State today: npm has 0.5.0, the repo says 0.6.0 (never published); there are no git tags and no changelog;
the README pictures are older than 13 commits that changed the rendering; `docs/AUTHORING.md` repeats lists
that live in code; the deploy bypasses the git state.

Read `README.md` in this folder first.

## E10-01 The documents that generate themselves
- Goal: every list in `docs/AUTHORING.md` that exists in code (bones, landmarks, cameras, props, muscles,
  drishti, relations of `expect`) is generated, and a test fails when it drifts.
- Why: the same fact in code and in prose drifts; the doc still said "20-bone rig" in one place.
- Files: `docs/AUTHORING.md` (generated blocks between markers), `scripts/write-docs.ts` (new),
  `tests/docs.test.ts` (new).
- Proof: the test; changing a camera preset without regenerating fails it.
- Depends on: E3-17, E5-13. Size: S.

## E10-02 The authoring guide for v3
- Goal: a person or an AI can author a correct asana from `docs/AUTHORING.md` alone: the loop is write,
  lint, `expect`, look from three sides.
- Why: the guide describes format 2 and a side-view habit that produced 29 wrong poses.
- Files: `docs/AUTHORING.md`, `README.md`.
- Steps: sections: the body and its frames; directions and joint angles; sides; contacts and `expect`;
  variations; props; the review protocol (E6-01); common mistakes with pictures from `npm run look`.
- Proof: an agent that has never seen the repo authors one new pose from the guide only, and it passes lint
  and the reviewer agent on the first or second try; the transcript is linked in the commit.
- Depends on: E6-20. Size: M.

## E10-03 `CLAUDE.md` says what is true now
- Goal: the golden goal, the doctrine, the folder list and the gates in `CLAUDE.md` match the repo after E1
  to E9.
- Why: it is the first file every AI reads.
- Files: `CLAUDE.md`, one short `CLAUDE.md` per package.
- Steps: doctrine: no legacy paths and one format version; one direction of dependencies; no view-specific code; the list of
  packages; how to look (`npm run look`); how to change goldens.
- Proof: every path named in it exists (test in `tests/docs.test.ts`).
- Depends on: E9-44. Size: S.

## E10-04 Versions, changelog, release script
- Goal: `npm run release:version -- major` raises all packages in lockstep and closes the changelog entry;
  that commit goes to `main` like any other. `npm run release` then prints the plan, and
  `npm run release -- --publish <version>` publishes from a clean `main` equal to `origin/main` and tags
  `v<version>`. (Corrected: one command cannot write an entry and also start from a clean, pushed tree.)
- Why: no tags and no changelog exist; a release must be one command for the next 30 years.
- Files: `CHANGELOG.md` (new, with the history from 0.1.0 reconstructed from the commit subjects),
  `scripts/release.ts`, `scripts/release-version.ts`, `scripts/release-plan.ts`, `scripts/changelog.ts` (new),
  `scripts/pushed-commit.ts` and `scripts/step.ts` (new, taken out of `scripts/deploy-studio.ts`),
  `.changeset/config.json` (new), `package.json`.
- The tool is `@changesets/cli`. It raises all packages, what they need of each other and the root to one
  exact version, publishes those first that others need, passes the access, asks for the second factor and skips
  what npm has already. Checked and not taken: npm alone (tried: `npm version --workspaces` leaves the internal
  dependencies at the old version and then fails with E404; `npm publish --workspaces` stops at the first package
  that is on npm already, so it cannot go on after a break); `release-it` (needs the plugin
  `@release-it-plugins/workspaces`, whose release 6.0.0 accepts release-it 17 to 19 while release-it is at
  21); `lerna` (brings `nx` and about 45 direct dependencies). Its own changelogs and tags are switched off: they
  are one per package, and we want one.
- Steps: the script refuses a dirty or unpushed tree and runs
  `verify` and `npm run check:packages` (E2-10: installs the packed tarballs outside the repo and uses them).
  npm publishes a scoped package as restricted unless told `--access public`; four of the five names are new.
  Semver rule written into `CHANGELOG.md`: the format version and the package version are
  separate; a format change is a new format version, and the code reads exactly one.
- Proof: without `--publish` the plan is printed and nothing changes; on a dirty tree it exits non-zero;
  `tests/scripts/release.test.ts` runs the script against a registry of its own and fails on any write.
- Depends on: E2-10. Size: M.

## E10-05 The format promise
- Goal: `docs/spec/PROMISE.md` states on one page what asanakit guarantees for files, and tests hold the code to every sentence.
- Why: a promise that is not tested is a wish.
- Files: `docs/spec/PROMISE.md` (new), `docs/spec/published-schemas.json` (new, written by `npm run release:version`),
  `scripts/published-schemas.ts` (new), `scripts/{release,release-version,write-schemas}.ts`, `tests/format/promise.test.ts` (new),
  `tests/scripts/release.test.ts`, `tests/format/content-hash-list.ts` (its comment), links in `README.md` and `docs/spec/format-v3.md`.
- Which test holds which sentence:

  | Promise | Test |
  |---|---|
  | one version; another one is the only problem reported, with both numbers | `packages/engine/src/format/version.test.ts` |
  | every command refuses such a file and writes nothing; no command changes the file it reads | `tests/format/promise.test.ts` (new) |
  | the first document decides for a file with several | `packages/engine/src/format/bundle.test.ts` |
  | an unknown word or key is an error with its line | `packages/engine/src/format/every-problem.test.ts`, `errors.test.ts`, `strict.test.ts` |
  | a sheet draws the exact pose it names, or gives an error | `packages/engine/src/sheet/resolve-sheet.test.ts`, `packages/cli/src/commands/render.test.ts` |
  | `x-` keys are kept and never read | `packages/engine/src/format/strict.test.ts`, `content-hash.test.ts` |
  | writing keeps content and hash; numbers, defaults | `tests/property/text.test.ts`, `tests/format/serialize.test.ts`, `packages/engine/src/format/serialize.test.ts` |
  | comments are lost | `tests/format/promise.test.ts` (new) |
  | the hash is the same everywhere and hangs on content only | `tests/format/content-hash.test.ts`, `packages/engine/src/format/content-hash.test.ts`, `tests/property/content.test.ts` |
  | a published schema never changes | `tests/format/promise.test.ts` and `tests/scripts/release.test.ts` (new parts), `tests/format/schema-files.test.ts` |
  | SVG and PNG have the same bytes on every machine, a GLB the same scene | `tests/golden/render.test.ts`, run on Linux by CI and on a Mac before a commit; `tests/render/last-bit.test.ts` |
  | a GLB has the same bytes on one machine | `packages/three/src/node/gltf.test.ts` |
  | a PDF has the same bytes on every machine | `packages/pdf/src/pdf.test.ts`, a stored hash |
  | old versions of bundled poses are kept, unchanged | `tests/library/revisions.test.ts` |
  | a settled figure is the same on one machine | `packages/physics/src/settle.test.ts`, `tests/integration/all-formats.test.ts` |
  | the message and the links on the page are right, and the changelog names the release that began this version | `tests/format/promise.test.ts` (new) |

- Decided: **a schema is published by the first release that carries it.** `npm run release:version` writes the hash of every new schema into
  `docs/spec/published-schemas.json`, `npm run release` refuses a schema that is not on the list, and from then on the test fails when a
  listed file is changed or gone. So there is no switch to remember, and today the list is empty, which is the truth: format 3 may
  still change. Rejected: a rule "strict when the version is 1.0.0 or more", because it says nothing about the files of format 4 while
  they are being made; a comparison with the git tag of the last release, because CI has no tags; the first deploy, because the
  Studio is deployed while the format is still being finished.
- Decided: **every change of a published schema is a new version of the format, also a new optional field.** The file at a published address
  cannot change, and an older release would refuse the new field as unknown although it says that it reads this version.
- Decided: the page promises GLB bytes on one machine only. Measured on 2026-12-26 with all 108 bundled poses: not one GLB has the same bytes on
  a Mac (ARM, Node 26) and on Linux (x86-64, Node 22), because its coordinates are not rounded. `scripts/golden-scene.ts` says so and compares the scene.
- Decided: how to open an old file is advice on the page and no promise, because npm keeps old releases and we do not. Tried once: release 0.5.0
  draws a file of format 2.
- Proof: the tests above.
- Depends on: E3-17. Size: S.

## E10-06 README and examples for 1.0
- Goal: the README shows what asanakit is in one screen, with pictures generated by the gallery script, and
  links to the Studio, the spec and the authoring guide.
- Files: `README.md`, `examples/`, `scripts/gallery.ts`, one README per package.
- Proof: the examples test of E1-05 is green; every link in the README answers 200 (checked by a script in
  the release run).
- Depends on: E5-15, E6-20. Size: S.

## E10-07 Release
- Goal: version 1.0.0 of the packages is on npm, the Studio is deployed from the same commit, the tag is
  pushed.
- Why: the point of the roadmap.
- Files: none (release run).
- Steps: `npm run release:version -- major`, commit, push; `npm run release` (the plan); `npm login`;
  `npm run release -- --publish 1.0.0` (runs `verify` and `check:packages` itself; after a break the same
  command goes on); `npm run deploy` (the script of E0-13); then check: `npm view
  @franzenzenhofer/asanakit version` prints 1.0.0, `npx @franzenzenhofer/asanakit lint` runs from a clean
  folder, `curl -sI` on the Studio and on the three schema URLs shows 200 with the right content type, an
  old `#/p/` link and an old `#/s/` link open on the live site.
- Proof: the outputs of those checks in the release notes.
- Depends on: everything else. Size: S. Publishing to npm and deploying are outward-facing: the owner gives
  the go for this ticket.
