# @franzenzenhofer/asanakit

**Yoga asanas as data, drawn as stick figures.** This is the command line of
[asanakit](https://github.com/franzenzenhofer/asanakit#readme), and all of its packages in one import for Node.

![Sun Salutation A, eleven stick figures in two rows](https://raw.githubusercontent.com/franzenzenhofer/asanakit/main/examples/sun-salutation.png)

It needs [Node.js](https://nodejs.org) 22.13 or later.

```bash
npm install -g @franzenzenhofer/asanakit
```

```bash
asanakit list
asanakit render navasana -o boat.svg --title
asanakit render navasana --camera three-quarter -o boat.png
asanakit view navasana
asanakit gltf navasana -o boat.glb
```

To try it without installing, write `npx @franzenzenhofer/asanakit` in the place of `asanakit`. The package has this long name because npm refuses the
name `asanakit`: it is too close to `asynckit`, which has nothing to do with it.

## Commands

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
is. A warning of `lint` alone does not. A reader that closes the pipe before everything is
written ends the program without a message and with status 141, as for any other program.

## In your own code

```bash
npm install @franzenzenhofer/asanakit
```

```js
// boat.mjs: run it with `node boat.mjs`
import { writeFile } from 'node:fs/promises';
import { bundledLibrary, readFontFile, renderPng, renderSvg, sheetToPdf } from '@franzenzenhofer/asanakit';
import { settlePose } from '@franzenzenhofer/asanakit/physics';

const { poses, sheets } = bundledLibrary();

const boat = poses.get('navasana');
await writeFile('boat.png', renderPng(renderSvg(boat, { title: true }), { width: 1200 }));
await writeFile('boat-at-rest.svg', renderSvg(boat, { skeleton: await settlePose(boat) }));

const { pdf } = await sheetToPdf(sheets.get('surya-namaskara-a'), { readFont: readFontFile });
await writeFile('sun-salutation.pdf', pdf);
```

- [Every exported name](https://github.com/franzenzenhofer/asanakit/blob/main/packages/cli/api.md) with its signature
- [How to write an asana](https://github.com/franzenzenhofer/asanakit/blob/main/docs/AUTHORING.md)
- [The format](https://github.com/franzenzenhofer/asanakit/blob/main/docs/spec/format-v3.md) of poses and sheets
- [What changed](https://github.com/franzenzenhofer/asanakit/blob/main/CHANGELOG.md) in each release

## Licence

MIT
