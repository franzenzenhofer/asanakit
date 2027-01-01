# The engine

Pure TypeScript: no page, no disk, no WASM. What stands here has to work in a browser and in Node alike.

| Folder in `src` | What it is responsible for |
|---|---|
| `src/core` | the maths, the rig of 21 bones, the solver, cameras, the floor. Knows no other folder |
| `src/format` | from a text to a checked document and back: schemas, problems, variations, the content hash. Knows only `src/core` |
| `src/anatomy` | what a body can do: joint ranges, muscles, the claims in `expect`, the findings of lint |
| `src/render` | from a skeleton to SVG: camera, body, props, words, the pages of a sheet |
| `src/props` | one module for each prop, which says of which shapes in the room it consists. The picture and the 3D scene both use them |
| `src/edit` | every change of a pose, as pure functions around `reduce`, and posing by hand |
| `src/sheet` | every change of a sheet, and `resolveSheet`, which gives a sheet the poses it names. Behind it a sheet carries all its poses |
| `src/library`, `src/search` | a set of files as poses and sheets, and finding one by any usual spelling |
| `src/standards` | keypoints as MediaPipe and COCO have them |

`src/index.ts` is all that others can use. Export a name there only when somebody needs it, in the group that says who.

## One fact, one place

- the words a file may use: `src/format/vocabulary.ts`
- how long the bones are: `src/core/rig.ts`; what sits on them and how thick it is: `src/core/body.ts`
- how far a joint goes, and what its movements are called: `src/anatomy/rom.ts`
- when something touches the floor: `src/core/floor.ts` and `src/anatomy/ground.ts`
- how a style looks: `src/render/styles.ts`. A new look is new data there, not a branch in the code that draws

## When you change the format

- Change the spec, the schemas and the bundled files together. `tests/format/spec-coverage.test.ts` compares spec and schemas.
- Make every map with `strictMap`. It is what refuses unknown keys and lets the keys of others pass.
- A problem is a `Problem` (`src/format/problem.ts`), and its one English line comes from `src/format/problem-message.ts`. No text of zod or
  of the YAML reader may reach a person: `src/format/every-problem.test.ts` breaks every field in every way.
- What must hold for every document is a law in `tests/property`. Its documents are made from the JSON Schema, so a new field is in them
  at once; a rule between two fields needs its entry in `tests/property/rules.ts`. Try other documents with
  `PROPERTY_SEED=7 PROPERTY_RUNS=2000 npx vitest run tests/property`. A bug that a law finds also gets an example beside its source.
- A schema that a release has published never changes again: `docs/spec/published-schemas.json` lists them, and only
  `npm run release:version` writes that list.

## When you change what is drawn

- A draw function gets one `RenderContext`. It reads the projected scene and never goes back to the pose.
- The sine of an angle may differ in its last bit between two machines. No line may come or go because of it:
  `tests/render/last-bit.test.ts`.
- `tests/render/default-figure.test.ts` holds the default figure to what a teacher draws by hand.
- An outlined body is drawn from lines that are cut to what is seen (`src/render/body/contour.ts`). Never lay paper over a line to
  hide it: `tests/render/contour.test.ts` holds every pose from seven cameras to closed outlines without loose ends.
- A new element or attribute in the SVG needs its line in `packages/pdf/src/svg-tree.ts`, or there is no PDF any more.
- `src/render/vendor` is the pen, taken from another project with its licence in `licenses`. Do not tidy its arithmetic: every line of
  every figure comes out of it.
- `fonts` has the one font of all pictures, and `fonts/README.md` its origin. `src/render/font.ts` lists the faces.
