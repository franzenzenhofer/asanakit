# asanakit

**Programmatic stick-figure and body-posture visualization for yoga, in 2D and 3D.**

Describe a posture as data. Get a correct, deterministic, machine-readable illustration -
from any camera angle - plus an interactive 3D viewer, a GLB model, and physics-correct
positioning when you ask for it.

```bash
npx @franzenzenhofer/asanakit render adho-mukha-svanasana -o downdog.svg --style anatomy --title
npx @franzenzenhofer/asanakit render virabhadrasana-b --camera three-quarter -o warrior.png
npx @franzenzenhofer/asanakit view utthita-trikonasana --open      # orbit it in 3D, offline
npx @franzenzenhofer/asanakit html --all -o library.html --open    # the whole library in ONE page
npx @franzenzenhofer/asanakit gltf navasana -o boat.glb            # a model any 3D viewer opens
npx @franzenzenhofer/asanakit sheet --sheet ashtanga-primary -o primary-series.png --columns 6 --numbered
```

Every pose solves to a real **3D skeleton** (quaternion forward kinematics over a 21-bone
rig). The 2D pictures are camera projections of that solve - front, back, side, any azimuth
and elevation - rendered without a browser or a GPU, byte-identical on every machine. It
ships with a **154-pose library** - the full Ashtanga Primary Series plus standing, seated,
twist, backbend, inversion, arm-balance, core and restorative asanas - and four
practice sheets.

## asanakit Studio - the online editor

**[asanakit.franzai.com](https://asanakit.franzai.com)** - the whole engine in the browser,
mobile-first. Browse all 154 poses, fork any of them, edit every joint with tap-to-select
bones and degree sliders (with live anatomical lint and an orbitable 3D view), save your own
asanas, and compose practice sheets that print as exact, vector A4/Letter pages. Everything
runs client-side; the app is `apps/studio/` in this repo (`npm run studio:dev`).

![The Ashtanga Primary Series rendered by asanakit](examples/ashtanga-primary-series.png)

## One pose, any viewpoint

The posture is the data; the viewpoint is just a parameter:

![Warrior II orbited through five cameras](examples/orbit.png)

---

## Why it exists

Every other option is a dead end. Traced SVG artwork is unposeable. Pose-estimation
datasets give you keypoints scraped from photos, with no joint angles, no licence you can
use, and no way to say "now bend that knee ten degrees more". 3D mannequin tools are GPL,
or need a GPU, or both.

asanakit takes the third path: a **21-bone 3D kinematic rig** plus a **declarative pose
format**. The posture is the data. Every picture - flat or interactive - is a pure
function of it.

## What you get

- **A pose format** (`.pose.yaml`) with a published JSON Schema. Joint rotations in full
  anatomical vocabulary (`flex`/`extend`, `abduct`/`adduct`, `twist` or
  `internalRotation`/`externalRotation`), absolute bone directions (`azimuth` /
  `elevation`), a default camera, 3D props, annotations, muscle activation, teaching cues.
- **3D forward kinematics** over a 21-bone humanoid rig with anatomical proportions. The
  rotation axes live in the rig as data, so left and right are exact mirrors by construction.
- **Any-angle 2D rendering.** Orthographic camera, body and props sorted by depth, a gap where limbs cross,
  deterministic SVG/PNG with `data-bone` / `data-muscle` / `data-annotation` hooks. No GPU.
- **An interactive 3D viewer.** `asanakit view` writes ONE self-contained offline HTML file
  (three.js inlined): drag to orbit, scroll to zoom, white background.
- **Showcase pages.** `asanakit html` (and `render -o pose.html`) embed EVERYTHING in one
  offline file: the interactive viewer with a pose picker plus a gallery of deterministic
  inline SVG renders - a whole practice, the whole library, or one pose orbited.
- **GLB / glTF export** via three.js - open the posture in any 3D viewer, rotatable and
  zoomable, in the same styles as the pictures.
- **Physics when necessary.** `--settle` drops the figure
  onto the ground plane with [Rapier](https://rapier.rs) and lets it rest on its true
  support. The authored pose is preserved exactly; only position and orientation change.
- **An anatomical validator.** Knees and elbows that bend backwards are rejected. A pose
  declares which parts of the body touch the floor, and asanakit checks that they do.
- **Left and right, told apart.** The left side has its own tone, dark gray by default, in 2D and
  3D alike (`--left-color` and `--right-color` choose others for a picture) -
  driven by the skeleton's bone sides, so a profile finally says which leg is forward.
- **3D props.** Mat, block, strap, wall, bolster, chair, blanket and the ground are real things in the room, with a place
  and measures of their own - correct in the viewer, the GLB and every 2D projection.
- **Five styles**, all pure token data, each readable in a 45 mm cell on a black and white printer: `stick` (Hand-drawn, the
  default), `blueprint` (Ruled), `outline` (Outline), `solid` (Solid) and `anatomy` (Anatomy). In the last three trunk, arms
  and legs have their own thickness at every joint. The shape is the projection of a body in space, so a thigh that points
  at the camera is a circle and a twist shows.
- **Keypoint export** to MediaPipe-33 and COCO-17 - now with real z.
- **Practice sheets and contact sheets** - render a whole practice in one command.

## The same posture, five ways

![Every style](examples/styles.png)

## Anatomy, not decoration

Each muscle lies in space on the side of the bones where it belongs, runs from where it begins to
where it ends, and turns and bends with the body, so the chest is never drawn
behind the back. What you see are the muscles the pose names, on the side of the body that faces the camera: a full patch
works, a striped one is stretched. That holds on a black and white print too.

![Downward dog with muscle activation](examples/anatomy.png)

## Install

```bash
npm install -g @franzenzenhofer/asanakit   # the CLI is called `asanakit`
npx @franzenzenhofer/asanakit --help       # or run it without installing
```

The npm registry refuses the bare name `asanakit` (too close to the unrelated
`asynckit`), so the package is scoped. The command it installs is `asanakit`.

## The format

```yaml
asanakit: 3
kind: pose
id: utthita-trikonasana
name: Extended Triangle
sanskrit: Utthita Trikoṇāsana
family: standing
breath: exhale
drishti: hastagra
cues:
  - Reach sideways out of the waist before you tilt down
contact: [toeL, toeR, handTipL]
camera: front                                    # the pose's default viewpoint
figure:
  root:
    roll: -65                                    # the whole figure cartwheels over the front leg
  aim:                                           # directions, seen from the figure itself: azimuth on its
    thighL: { azimuth: 90, elevation: 20 }       # compass (0 = forward, 90 = its left), elevation from
    thighR: { azimuth: 90, elevation: -70 }      # its horizontal (90 = the way its head goes when it stands)
    spine: { azimuth: 0, elevation: 90 }
    upperArmL: { azimuth: 90, elevation: -15 }
    upperArmR: { azimuth: -90, elevation: 15 }
  joints:                                        # or anatomical rotations relative to the parent
    footL: { abduct: 10 }                        # flex / abduct / twist, in degrees
props:
  - type: mat
muscles:
  engaged: [obliques, quadriceps]
  stretched: [hamstrings, adductors]
```

How to write an asana, from an empty file to one that is right: **[docs/AUTHORING.md](docs/AUTHORING.md)**. What you can rely on for your files, also when the format changes:
**[docs/spec/PROMISE.md](docs/spec/PROMISE.md)**.

## CLI

| Command | What it does | Options |
|---|---|---|
| `asanakit render <pose> -o out.svg` | a picture of one pose, `.svg`, `.png` or `.pdf` | drawing options, `--title` |
| `asanakit render <pose> -o pose.html` | one page with the 3D viewer and the pose from five sides | `--style`, `--camera`, `--settle`, `--lib` |
| `asanakit sheet <poses...> -o sheet.png` | many poses on one contact sheet, `.svg`, `.png` or `.pdf`; `--all` or `--sheet <id>` in place of the poses | drawing options, `--columns`, `--numbered`, `--sheet-title` |
| `asanakit sheet --spec my.sheet.yaml -o sheet.html` | the paper pages of a sheet file, ready to print; as `.pdf` one file with all pages, as `.svg` or `.png` one file per page | `--paper`, `--style`, `--columns` or `--pages`, `--settle`, `--lib`, `--scale` |
| `asanakit strip <from> <to> -o strip.png` | the way from one pose to another as frames in a row, `.svg` or `.png`, on one ground line and in one size | drawing options, `--frames` |
| `asanakit view <pose>` | the interactive 3D viewer as one offline HTML file | `-o`, `--style`, `--camera`, `--settle`, `--open`, `--lib` |
| `asanakit html <poses...> -o page.html` | one offline page: 3D viewer with a pose picker, and a gallery; `--all` or `--sheet <id>` in place of the poses | `--style`, `--title <text>`, `--settle`, `--open`, `--lib` |
| `asanakit gltf <pose> -o pose.glb` | a 3D model, `.glb` or `.gltf` | `--style`, `--settle`, `--lib` |
| `asanakit keypoints <pose>` | MediaPipe-33 or COCO-17 keypoints (x, y, z), as JSON | `--format mediapipe33` or `coco17`, `--normalize`, `--settle`, `--lib` |
| `asanakit landmarks <pose>` | where every named point of the body is, as a table; with `--json` the whole solved 3D skeleton | `--json`, `--settle`, `--lib` |
| `asanakit list` | the poses and sheets of the library | `--json`, `--lib` |
| `asanakit validate <files...>` | is it written correctly? Files of any kind, also with several documents, against the format | |
| `asanakit lint [poses...]` | can a body do it? Poses against the limits of a real body, and whether their counterposes exist; without a name, the whole library | `--lib` |
| `asanakit schema [pose\|sheet\|collection\|backup]` | the JSON Schema of that kind of document, `pose` without a word | |
| `asanakit vocab` | every word the format has a list for: joints and their axes, landmarks, muscles, styles, cameras, breaths, sides, gazes, families, papers | |

A `<pose>` is an id of the library or a pose file. `--lib <dir>` takes the poses from a folder of your own, also the base of
a pose file that `extends` another pose.

Drawing options: `--style`, `--width`, `--height`, `--camera` (a preset such as `back`, or `"azimuth=30,elevation=15"`),
`--settle`, `--left-color`, `--right-color`, `--joints`, `--caption`, `--gaze`, `--breath`, `--muscles`, `--no-muscles`, `--background`,
`--scale` (PNG only), `--lib`. Sizes are whole numbers. A colour is a name or `#rrggbb`; a PDF takes only `#rrggbb`.

`--gaze` draws the `drishti` of a pose as a short dashed line from between the eyes, or as a dot when it points straight
at you. `--breath` draws its `breath` as a sign in the corner: a triangle up is inhale, down is exhale, a square is hold,
a wave is free. A pose that does not name them gets no mark.

The extension of `-o` picks the format; one that the command cannot write is an error. So is an option that would
change nothing, or one that is given twice: a contact sheet always prints the names and has no `--title`; `--lib` has no use
when every pose is a file that extends none, except for `lint`, which looks up their counterposes there, or when a sheet file
carries all its poses whole.

A sheet file says itself how its pages look. `--paper`, `--style` and `--columns` take the place of the same words in its `print`, for
this one print; the file is not changed. Everything else is changed in the file.

The pages of a sheet file as `.svg` or `.png` are numbered: `-o week.svg` writes `week-1.svg`, `week-2.svg` and so on, or `week.svg` when
there is only one page. Printing again writes over them. A page left from an earlier, longer print stays, and a message names it.
When a folder has the name of a page, nothing is written.

`validate` and `lint` go through everything they were given, print what is wrong, and end with status 1 if something
is. A warning of `lint` alone does not. A reader that stops early, as in `asanakit lint | head -2`,
ends the program without a message and with status 141, as for any other program.

## Library API

```ts
import {
  parsePose, renderSvg, renderPng, validatePose, solvePose, exportGlb, buildViewerHtml, readViewerBundle,
} from '@franzenzenhofer/asanakit';
import { settlePose } from '@franzenzenhofer/asanakit/physics';

const pose = parsePose(yamlSource, 'triangle.pose.yaml');

const issues = validatePose(pose);                          // [] means anatomically sound
const svg = renderSvg(pose, { style: 'anatomy', camera: 'three-quarter', title: true });
const png = renderPng(svg, { width: 1200 });

const skeleton = solvePose(pose);                           // the solved 3D figure
const glb = await exportGlb(skeleton);                      // a Uint8Array
const html = buildViewerHtml(skeleton, {
  bundle: await readViewerBundle(),                         // the viewer's script, which goes into the page
  title: pose.name,
  camera: { azimuth: 30, elevation: 15, roll: 0 },
});
```

A practice sheet as a PDF, with its font inside, from a sheet that carries its poses:
`const { pdf, problems } = await sheetToPdf(sheet, { readFont: readFontFile })`. `problems` says when the sheet needs more
pages than it asks for. In a web page take [`@franzenzenhofer/asanakit-pdf`](packages/pdf/README.md) and read the font files
from your own server.

Physics is a separate import, and the Rapier WASM is loaded when the first figure settles. To
draw a figure settled on the floor, pass its skeleton:
`renderSvg(pose, { skeleton: await settlePose(pose) })`.

Every exported name with its signature is listed in [`packages/cli/api.md`](packages/cli/api.md), and what comes
from the engine in [`packages/engine/api.md`](packages/engine/api.md).

## Built for machines as well as people

- Errors name the field and the file, and report every problem at once.
- `asanakit schema` and `asanakit vocab` are the full contract - a model can discover the
  entire vocabulary without reading the source.
- `asanakit lint` turns "does this look right" into a check that either passes or fails.
- Rendering is deterministic, so output diffs are meaningful in review. (Physics-settled
  output is deterministic per machine: fixed timestep, two runs are identical.)

## Licence

MIT.

Dependencies are all permissive: `three` (MIT), `@dimforge/rapier3d-compat` (Apache-2.0),
`commander` (MIT), `zod` (MIT), `yaml` (ISC), `pdfkit`, `fontkit` and `fflate` (MIT), `@rgrove/parse-xml` (ISC),
`@resvg/resvg-js` (MPL-2.0, used unmodified as a dependency).

The pen of the pictures is code taken from `perfect-freehand` 1.2.3 (MIT). It is in
`packages/engine/src/render/vendor/`, its licence in `packages/engine/licenses/`.

The font of the pictures is Source Sans 3 by Adobe, under the SIL Open Font License 1.1. Its files and their licence
are in `packages/engine/fonts/`.

The MediaPipe-33 and COCO-17 keypoint layouts restate the public layouts published by the
Apache-2.0 licensed MediaPipe and tfjs-models projects.
