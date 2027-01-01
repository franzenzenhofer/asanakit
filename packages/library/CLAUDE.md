# The library

Data and the little code that lists it. It depends on nothing, not even on the engine.

- `poses/yoga/<family>/<id>.pose.yaml` is an asana, `poses/sheets/<id>.sheet.yaml` a sheet. The family is the folder and the id the file name.
- A file is exactly what `serializeDocument` writes: no comments and no defaults. What a comment would say belongs in a field.
- An asana that is added or removed also changes `tests/library/pose-ids.json`, and a new one needs its source in
  `docs/library/references.md`.
- Every pose shows its right side, and `expect` says what makes it this asana. Take the claims from the source, not from the figure. Never
  loosen a claim to get lint clean.
- What lint may still find in the bundled poses is listed in `docs/roadmap/E6-lint-findings.md`. A new finding is a pose to repair.
- `revisions` holds every version in the present format that was ever on `main`, named by its content hash, because sheets of other people ask for them.
- `src/index.ts` reads the folder, so an edited file counts at once. Consumers get a list that `scripts/build-index.ts` writes during the build.
