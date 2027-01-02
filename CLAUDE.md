# asanakit

## Golden goal

**asanakit is the best asana visualization engine: declarative pose data in, deterministic 2D printouts
and explorable 3D out.** Correct physics when necessary; driveable end-to-end by AI and by CLI.

Everything in this repository serves that goal. If a change does not make the poses truer, the
pictures better, or the machine-driveability stronger, it does not belong here.

## The one rule

Poses are data, not code. If a posture looks wrong, fix the `.pose.yaml`, not the renderer.
If the renderer is wrong, there is a test missing.

## Doctrine

- **One 3D core.** `solvePose` turns every pose into one 3D skeleton, and every picture, sheet, PDF and model is made from that.
  2D is a camera projection of it. No code makes a single view look right: fix the pose, the rig or the projection.
- **No legacy paths, one format version.** `docs/spec/format-v4.md` defines it, and a file in any other version is refused as a
  whole. Whoever changes a shape changes everything that uses it in the same commit, and no code for the old shape stays.
- **No fallbacks.** When something required is missing, fail early and say what. Never put something else in its place.
- **One direction of dependencies:** format, engine, outputs, app. `npm run deps` refuses every other import and gives the reason.
  A package is imported by its name, never by a path into it.
- **The same input gives the same output.** `docs/spec/PROMISE.md` says how far that goes for each kind of file.

## Where things are

Before you change something in one of these folders, read the `CLAUDE.md` in it.

| Folder | What it is |
|---|---|
| `packages/engine` | the format, the solver, the checks of the body, SVG, sheets, editing, search. The same in a browser and in Node |
| `packages/library` | the asanas and sheets as YAML, and every published version of them |
| `packages/three` | GLB and glTF, the offline 3D page, the interactive viewer |
| `packages/pdf` | the SVG pages as one PDF |
| `packages/physics` | lets a figure come to rest on the floor |
| `packages/cli` | the command line, and what else needs Node. Published as `@franzenzenhofer/asanakit`, which hands on the others |
| `apps/studio` | asanakit Studio, the web app for teachers. Deployed, never published |

A package gives out `packages/<name>/src/index.ts` and what else stands under `exports` in its `package.json`; `packages/*/api.md` has every
name with its signature. The command line starts in `packages/cli/src/bin.ts`, the Studio in `apps/studio/src/main.tsx`.
`scripts/` has the commands of the root `package.json`, and each file begins with what it does. A test stands next to its source; one that
needs the bundled poses or several packages is in `tests/`. How to write a pose is in `docs/AUTHORING.md`, the rules of the bundled ones in
`docs/library/README.md`, the design of the Studio in `docs/design/README.md`.

## Run and check

Nothing has to be built first: in this repository the name of a package leads to its source. Only a bare `tsx` or `node` takes the last
build, so start the command line with `npm run -s dev -- <command>`.

```bash
# Quick, while you work
npm run typecheck
npm run lint                              # the rules of the code, each with its message
npm run deps                              # the borders between folders and packages
npx vitest run tests/docs.test.ts         # one test file, or a folder
npm test -w packages/engine               # all tests of one package
npm run -s dev -- lint                    # can a body do every bundled pose, and is each what it claims to be

# Slow, before a commit
npm run check                             # typecheck, lint, deps and all tests, the expensive ones on a sample: 6.5 minutes with four workers on a busy Mac
npm run sweep                             # the expensive tests on every asana and every sheet; what was green for the same state is not run again
npm run verify                            # all of it with coverage floors, then the build and the Studio build
npm run test:browser                      # the tests in Chromium, which verify leaves out and CI runs: see apps/studio/CLAUDE.md
npm run build && npm run check:packages   # after a change of exports or a package.json: installs the packages outside the repository
```

## Look at it

Lint proves that a posture is possible. Only the eye proves that it is the right one. So a change of a pose or a picture is not done
before you have opened the pictures.

- `npm run look -- <id>` draws poses from several sides, `npm run look` all poses, styles and printed sheets. Both write to `out/look/`.
- `npm run -s dev -- view <id> -o out/<id>.html` writes a page with the figure in 3D, to turn it. It needs
  `npm run build -w packages/three` once before.
- `npm run gallery` draws the committed pictures of the README and the guides again. Look at those that changed.

The agents in `.claude/agents` do this as reviewers: `pose-reviewer` judges figures, `asana-kinesiologist` the words about body and yoga.

## Files that only a command writes

Never edit them by hand. A test compares each and names its command. When you changed what is on the left:

| Changed | Command | It writes |
|---|---|---|
| a font file | `npm run font:widths`, `npm run font:notice` | letter widths for the engine, outlined words for the Studio |
| the format | `npm run schema:update` | `apps/studio/public/schema` |
| an exported name or type | `npm run api:update` | `packages/*/api.md` |
| a list, range or default of the format | `npm run docs:update` | the tables in `docs/AUTHORING.md` |
| a bundled pose | `npm run revisions:update` | `packages/library/revisions` |
| a pose or how anything is drawn | `npm run golden:update` | `packages/engine/golden` |
| the same, or the examples in the guide | `npm run gallery` | `examples`, `docs/library/families`, `docs/authoring` |
| the design tokens | `npm run studio:pictures` | icons and link preview in `apps/studio/public` |

After a rebase do not merge these files: take the side of `main`, run `git fetch origin`, then the commands you need from top to
bottom. If a golden changes and you did not mean it, the change is wrong, not the golden.

## Conventions a newcomer breaks first

- **Coordinates:** y is up, the figure faces +z, and +x is its own left. Files have degrees. SVG has y down, and the only place that
  turns it over is `packages/engine/src/render/project.ts`.
- **A problem in a document is data**, with path, line and code, and its sentence is made in one place. Never throw a text of your own.
- **An unknown key is an error.** A key that starts with `x-` belongs to somebody else: keep it, never read it.
- **The default figure is the traditional hand-drawn stick figure**, `docs/design/figure-reference.png`. Repair it, never redesign it.
- **Light design only**, on every page and in every style. No text on a screen is smaller than 16 px.

## Tickets, commits, deploy, release

- [How to work a ticket](docs/roadmap/README.md#how-to-work-a-ticket) has the steps, the form of a commit and the house rules for all
  code and text. They hold without a ticket too.
- **Nothing runs on GitHub**, by order of the owner: it costs nothing and nobody waits for it. Add no workflow. It only keeps the code.
  Before a commit goes to main: `npm run check`, and `npm run sweep` when asanas, sheets or the drawing changed.
- `npm run deploy` puts the Studio live. It wants a clean tree equal to origin/main and runs `npm run check` itself, unless that state
  has passed before. Never call wrangler directly.
- A release: `npm run release:version -- major`, or `minor` or `patch`, raises all versions and closes the entry in `CHANGELOG.md`, whose
  beginning says which of the three is right. As long as the version begins with `0.`, only `major` leads to 1.0.0. Commit and push that.
  `npm run release` then prints the plan, and `npm run release -- --publish <version>` publishes to npm from `main` and sets the tag.
  If it stops partway, run `npm run release` again: it says how to finish, from the commit with the tag, also when `main` has moved on.
- Deploying and publishing reach other people: only when the owner says so.
