# asanakit

**Yoga asanas as data, drawn as stick figures.** You describe a posture in a small text file. asanakit works out the body in space,
says whether a body can do it, and draws it from any side: as SVG, PNG or PDF, as a 3D page you can turn, or as a GLB model.

![Sun Salutation A, eleven stick figures in two rows](examples/sun-salutation.png)

- **For yoga teachers: [asanakit Studio](https://asanakit.franzai.com)**, the web app. Nothing to install, no account.
- **To write an asana: [the authoring guide](docs/AUTHORING.md)**, from an empty file to a posture that is right.
- **To read or write the files in your own program: [the format](docs/spec/format-v4.md)**, and [what we promise](docs/spec/PROMISE.md) for your files.

169 asanas and eight practice sheets come with it, among them the whole
[Ashtanga Primary Series](examples/ashtanga-primary-series.png).

## asanakit Studio

**[asanakit.franzai.com](https://asanakit.franzai.com)** is the web app for yoga teachers, on a phone and on a laptop. Open one of the
169 asanas or a ready sheet, change it, and it is your own; print it on A4 or Letter or save it as PDF, and send it to a colleague as a
link or a file, who can change it again. Change an asana by a tap on a variation or a prop, by pulling a part of the body in the drawing
or in 3D, or with exact numbers. There is no account: your work stays on your device, and after the first visit the Studio works without
a connection. The app is [`apps/studio/`](apps/studio/README.md) in this repo (`npm run studio:dev`).

## Install

You need [Node.js](https://nodejs.org) 22.13 or later.

```bash
npm install -g @franzenzenhofer/asanakit
```

The command is called `asanakit`. To try it without installing, write `npx @franzenzenhofer/asanakit` in its place.

## Five commands

```bash
asanakit list
asanakit render virabhadrasana-b -o warrior.svg
asanakit render virabhadrasana-b --camera three-quarter --style anatomy -o warrior.png
asanakit sheet --sheet surya-namaskara-a --columns 6 --numbered -o sun-salutation.png
asanakit view virabhadrasana-b -o warrior.html
```

The first lists the asanas and sheets, the last writes a page with the figure in 3D that works offline. All commands and options are in the
[README of the command line](packages/cli/README.md).

The posture is the data, and the side you see it from is a parameter:

![Warrior II from the front, at an angle, from the side, from the back and from above](examples/orbit.png)

## Your own asana

Save this as `my-boat.pose.yaml`:

```yaml
asanakit: 4
kind: pose
id: my-boat
name: My Boat
camera: side
contact: [ hipCenter ]               # what touches the floor
expect:                              # what must be true of the figure
  - { straight: kneeL }
  - { touch: [ ankleL, ankleR ], within: 0.08 }
figure:
  root: { pitch: -32 }               # the whole body leans back
  joints:                            # degrees, as an anatomist counts them
    neck: { flex: 8 }
    head: { flex: 8 }
    upperArmL: { flex: 58 }
    upperArmR: { flex: 58 }
    thighL: { flex: 118, abduct: -7 }
    thighR: { flex: 118, abduct: -7 }
    footL: { flex: -45 }
    footR: { flex: -45 }
props:
  - type: mat
```

```bash
asanakit lint my-boat.pose.yaml
asanakit render my-boat.pose.yaml -o my-boat.svg --title
```

`lint` says what no body can do, and which of your own claims in `contact` and `expect` are false. Then look at the picture: only the eye
tells whether it is the right posture. The [guide](docs/AUTHORING.md) shows how.

## In your own code

```bash
npm install @franzenzenhofer/asanakit
```

```js
// boat.mjs, beside my-boat.pose.yaml
import { readFile, writeFile } from 'node:fs/promises';
import { exportGlb, parsePose, renderPng, renderSvg, solvePose, validatePose } from '@franzenzenhofer/asanakit';

const pose = parsePose(await readFile('my-boat.pose.yaml', 'utf8'), 'my-boat.pose.yaml');
console.log(validatePose(pose));                    // [] when a body can do it

const svg = renderSvg(pose, { camera: 'three-quarter', style: 'outline', title: true });
await writeFile('boat.svg', svg);
await writeFile('boat.png', renderPng(svg, { width: 1200 }));
await writeFile('boat.glb', await exportGlb(solvePose(pose)));
```

Run it with `node boat.mjs`. Every exported name with its signature is in [`packages/cli/api.md`](packages/cli/api.md). For a web page
take the packages below: the engine is the same in a browser.

## What you get

- **One skeleton for every output.** A pose is solved to a 3D skeleton of 21 bones, and each picture is a view of it.
- **The same file, the same picture.** No browser and no GPU takes part, and with one release an SVG, PNG or PDF has the same bytes on
  a Mac and on Linux.
- **Five styles**, each readable in a 45 mm cell on a black and white printer: `stick` (Hand-drawn, the default),
  `blueprint` (Ruled), `outline` (Outline), `solid` (Solid) and `anatomy` (Anatomy), which shows the muscles that work and
  those that are stretched.
- **Practice sheets** on A4 or Letter with names, breaths, sides and your notes, as SVG, PNG, PDF or a page to print.
- **Props** in the room: mat, block, strap, wall, bolster, chair, blanket and the ground.
- **Made for programs and AI too.** `asanakit schema` prints the JSON Schema and `asanakit vocab` every word of the format, `lint` ends
  with status 1 when something is wrong, and an error names the file, the line and what is allowed there.
- **Physics if you ask for it.** `--settle` lets the figure come to rest on the floor with [Rapier](https://rapier.rs).

![Downward dog in all five styles](examples/styles.png)

## The packages

| Package | What it is for |
|---|---|
| [`@franzenzenhofer/asanakit`](https://www.npmjs.com/package/@franzenzenhofer/asanakit) | the command line, and everything below in one import for Node |
| [`@franzenzenhofer/asanakit-engine`](https://www.npmjs.com/package/@franzenzenhofer/asanakit-engine) | reads, checks, solves and draws poses and sheets, in a browser and in Node |
| [`@franzenzenhofer/asanakit-library`](https://www.npmjs.com/package/@franzenzenhofer/asanakit-library) | the asanas and sheets themselves, as YAML |
| [`@franzenzenhofer/asanakit-three`](https://www.npmjs.com/package/@franzenzenhofer/asanakit-three) | GLB and glTF, the offline 3D page, and the viewer for a web page |
| [`@franzenzenhofer/asanakit-pdf`](https://www.npmjs.com/package/@franzenzenhofer/asanakit-pdf) | sheets and pictures as PDF, in a browser and in Node |
| [`@franzenzenhofer/asanakit-physics`](https://www.npmjs.com/package/@franzenzenhofer/asanakit-physics) | lets a figure come to rest on the floor |

All have the same version. What changed in each release is in the [changelog](CHANGELOG.md).

## Development

```bash
git clone https://github.com/franzenzenhofer/asanakit.git
cd asanakit
npm install
npm run -s dev -- render navasana -o out/boat.svg   # the command line, from the source
npm run studio:dev                                  # the Studio, on this machine
npm run verify                                      # every check that must pass
```

[`CLAUDE.md`](CLAUDE.md) says how the code is arranged and which rules it follows, for people and for AI. The plan is in
[`docs/roadmap/`](docs/roadmap/README.md), the rules of the bundled asanas are in [`docs/library/`](docs/library/README.md).

## Licence

MIT. Some parts come from others:

- The font of the pictures is Source Sans 3 by Adobe, under the SIL Open Font License 1.1, in [`packages/engine/fonts/`](packages/engine/fonts/README.md).
- The pen of the pictures is code from `perfect-freehand` 1.2.3 (MIT), in `packages/engine/src/render/vendor/`, with its licence in
  `packages/engine/licenses/`.
- The icons of the Studio are from Lucide (ISC). Their licence is `apps/studio/public/lucide-license.txt`, and goes out with the Studio.
- PNG files are drawn by `@resvg/resvg-js` (MPL-2.0), an unmodified dependency.
- The keypoint layouts of `asanakit keypoints` are the public ones of MediaPipe and COCO.
