# Changelog

What changes for somebody who uses asanakit, newest first. All packages carry the same version and are released together:
`@franzenzenhofer/asanakit` (the command line and the whole API), `-engine`, `-library`, `-three`, `-pdf` and `-physics`.

## What a version number means

From 1.0.0 on:

- **Major** (2.0.0): something that worked stops working. An exported name, a command or an option goes or changes its
  meaning, or there is a new format version.
- **Minor** (1.1.0): something is new, or a picture of a file you already have changes on purpose.
- **Patch** (1.0.1): something is repaired, and every picture stays as it was.

The format has a number of its own, the `asanakit: 4` at the top of every file. It counts changes of the format, not
releases: most releases leave it alone. asanakit reads exactly one format version and refuses every other one with an
error that names both. So a new format version is always a major release, and the entry here says what to change in a file.

Whoever changes something a user can notice writes a line under "Unreleased" in the same commit.
`npm run release:version` turns that part into the entry of the new version.

## Unreleased

Compared with 0.6.0, which was never published to npm. If you come from 0.5.0, read the part about 0.6.0 too.

### What stops working

- **There are five styles: `stick`, `blueprint`, `outline`, `solid` and `anatomy`**, called Hand-drawn, Ruled, Outline, Solid and
  Anatomy. `ink`, `poster`, `minimal` and `silhouette` are unknown now; what `silhouette` drew is `solid`. Every style can be read
  in a 45 mm cell on a black and white printer. In the API `STYLE_NAMES` has the names, and the style tokens `label`,
  `props.accent` and `muscles.base`, `opacity`, `outline` and `outlineWidth` are gone.
- **Format 4 is the only format.** A file must begin with `asanakit: 4` and say its `kind`: `pose` or `sheet`.
  Files of the formats 1 to 3 are refused, and there is no converter. In a file of format 2 these two lines are the change for most poses. In a
  file of format 3 it is the number, and a list of muscles that names one twice has to name it once. A hash in a sheet or a variation has to be
  written anew, because every document has another one now.
- **The older drawings of the bundled poses start again with format 4.** `getRevision` gives none of those of format 3, which
  no sheet of today can ask for. What the Studio stored in a browser before is gone: it begins empty with every new format.
- **There are no sequences any more: a practice is a sheet.** The bundled ones are the files `*.sheet.yaml`. On the command line
  `--sequence <id>` is `--sheet <id>`, and the command `sequence` is gone; `sheet --sheet <id>` puts the same steps on one
  picture. In the API a library has `sheets`, and `expandSheet`
  and `layoutSheet` work on a sheet that carries its poses.
- **A sheet lists every pose it uses** in `poses`: whole, as a variation with `extends`, or as `{ id, hash }`. A step that names
  another pose is an error, and so is a pose that is missing in the library or has changed since. The new
  `resolveSheet` puts the poses in.
- **What a sheet looks like on paper is in `print`**: `paper`, `orientation`, `columns`, `style` and `show`. `header` is gone,
  because the name is printed there. New are `repeat` of a section, and `seconds`, `label`, `note` and `camera` of a step.
- **A printed sheet has the teacher's words on it.** Notes, `seconds`, the `repeat` of a section and, if you switch them on, the
  cues are printed. Long words break into lines, rows get as high as their words need, nothing is cut off, and no print is smaller than
  2.8 mm unless a page has no room left. `print.show` has the new switches `notes`, `count` and `side`; `breath` is the breath alone.
  In the API a layout has its texts in `header`, `footer` and in its cells, and no longer `headerInset`, `captionBand` and `look.heading`.
- **asanakit Studio is a new app**, see "Studio" below. It does not open the share links of the app before, and it does not show what was saved
  there. That work is still in the browser, untouched, but no page shows it any more.
- **Unknown keys are errors.** A typo such as `abducton` used to vanish without a word. Keys that start with `x-` are
  yours: they are kept and never read.
- **`figure.world` is `figure.aim`, and its directions turn with the figure.** `root.yaw`, `pitch` and `roll` now turn the
  aimed bones too, so a whole asana can be turned. To change a file: rename the key. If the root has no angles, the numbers
  stay. If it has, a direction must be turned back by them; with `yaw` alone, subtract it from every `azimuth`.
- **`twist` of an aimed arm or leg means external rotation on both sides**, as in `joints`. It was the other way round on
  the left. And without `twist` an aimed bone lies as section 4.2 of the format says; look at the head, and at knees,
  elbows, hands and feet that are not aimed themselves.
- **A bone in `aim` must say its `elevation`.** `handL: {}` and `handL: { azimuth: 90 }` are errors; write `handL: { elevation: 0 }`
  for a level bone. The `contentHash` of a pose with a level bone in `aim` is a new one.
- In the API the edit `set-world` is `set-aim`, the bone mode `world` is `aim`, and the type `WorldChannel` is `AimChannel`.
- **asanakit needs Node 22.13 or later**, all six packages alike.
- **The numbers of props and annotations have limits.** A measure ends at 14 body heights, a place at 100, and an angle at 360 degrees, also `yaw`, `pitch`
  and `roll` of the whole figure. Far larger ones gave pictures and models with broken numbers.
- **A variation is drawn with the exact base it names, or not at all.** A pose file whose base has changed since gets the published version with its
  hash; without one it is an error, where another figure was drawn beside a warning. In the API `resolveVariation` gives the pose itself, no
  longer `{ pose, problems }`, and takes older poses as `versions`.
- **A file that is not UTF-8 is an error** with the line and the column. The wrong letters were replaced without a word.
- **A folder given with `--lib` may not hold a document whose name does not say what it is.** It was passed over in silence; now it is named.
- `--width`, `--height` and `--scale` go to 100,000, `--columns`, `--pages` and `--frames` to 1000, and a PNG has at most 250 million pixels.
- YAML anchors, aliases, tags, merge keys and a key given twice are refused.
- **A text with a control character is refused**, with its line and the number of the character, such as U+0000. It made an SVG that no
  program could open. Tabs and line breaks are fine.
- **Numbers are rounded to 6 decimals when a file is read**, and no longer only when it is written. So a pose looks the same before and after
  it was saved. No bundled pose has more decimals.
- **A hash decides in a folder of files too** (`--lib`, `readLibrary`). A sheet that carries a base and names another version of it by its hash was
  drawn with the wrong one. When two different poses could be meant and there is no hash, that is an error now. `buildWholeLibrary` cannot compare
  hashes and refuses a file with one; use `readLibrary`.
- In a file with several documents these are told now: a sheet or a variation whose listed hash nobody can compare, because it does not say which exact pose it
  means, and a line `...`. A first document with `asanakit: "2"` in quotes refuses the whole file, as `2` does.
- **Another format version is the only thing said about a file, also when it stands in quotes or is a word** and the text has a mistake further down.
  Before, only a plain number was found there, and the mistake was told instead.
- **The files of the library lie in other folders**: a pose in `poses/yoga/<family>/<id>.pose.yaml` and a sheet in
  `poses/sheets/<id>.sheet.yaml` of `@franzenzenhofer/asanakit-library`. `primary.sheet.yaml` is `ashtanga-primary.sheet.yaml` now, after its
  id. `files`, the bundled library and `asanakit list` are in the order of the ids, no longer of the folders. No content and no hash changed.
  Among equal finds `searchPoses` puts the name of which least is missing first, so "trikonasana" is the Extended Triangle in any order of the library.
- **asanakit is for yoga only.** The 13 surf poses, the props `surfboard` and `wave`, the field `discipline` and the option
  `--discipline` are gone.
- **The API is an explicit list.** `@franzenzenhofer/asanakit` exports what its `api.md` names; vector helpers, raw schemas
  and SVG internals are no longer among it. `PoseParseError` is called `FormatError`.
- **`renderSheet`, `SheetOptions` and `skeletonKey` are gone.** A contact sheet is a layout like the printed sheet:
  `renderSheetPages(layoutGrid(poses, { columns, cellWidth, cellHeight, heading, numbered, drawing }))`, one page.
  `layoutSheet` and `layoutGrid` take solved skeletons as a list, one for each figure in its order.
- `lint` is stricter: it checks the whole range of motion of every authored joint. More than 10 degrees outside is an error.
- A neck bent more than 100 degrees is an error in `lint`. Up to there, beyond the range of a trained neck, it is a warning.
- `lint` measures the bones given in `aim` too: hips, shoulders, trunk, wrists and feet, and no longer only knees and elbows.
  They are judged like the angles under `joints`: more than 10 degrees outside the range is an error.
- A folded leg that is turned out further than a hip alone can, as in Lotus, has a finding of its own, `leg-turned-out`: a warning up to 115
  degrees, an error beyond. A sideways bend of a knee or an elbow of one degree or less is rounding, and no finding any more.
- **A pose that is not the same on both sides says which one it shows**, with `shows: left` or `shows: right`. The key
  `figure.mirror` is gone. A step with a side needs a pose with `shows`, and `side: both` starts with the right side, or
  with the `startSide` of the sheet.
- **The names of a pose are `name`, `sanskrit`, `translation` and `aliases`.** The field `english` is gone. `drishti` takes
  one of the gazes that `asanakit vocab` lists.
- **A pose has no field `physics`.** To let a figure settle, use the option `--settle`, or `settlePose` in the API.
- **Annotations, blocks and straps hold on to landmarks only**, such as `at: handTipL`. A pair of numbers there is an error:
  it was right for one camera only. The type `Anchor` is gone. Mats and furniture still stand at `[x, z]` in the room.
- **A wall stands in the room.** It has `at: [x, z]`, a point it goes through, and `yaw`, where its face looks. `x` and `facing` are
  gone, because they were a place in the picture. In the API `isFlat`, `FlatProp` and `SolidProp` are gone: every prop has shapes.
- **`asanakit landmarks` prints a table to read**: every named point with its place. The JSON it printed before comes with `--json`, as in `list`.
- In `render` and `sheet` a file extension the command cannot write is an error, and so is an option that would
  change nothing. `sheet` has no `--title`: a contact sheet always prints the names. `--optimize` is gone.
- `view`, `html` and `gltf` refuse a wrong extension, `html` refuses two sources of poses, and `--lib` beside nothing but pose
  files is an error. A closed pipe ends with status 141.

- **`figure.root.scale` is at most 10, and each number of `figure.root.position` is from -100 to 100.** Larger ones are an error:
  far out a figure lost its shape to rounding.
- **A letter that the bundled font lacks is an error in a PNG**, as in a PDF, where it was left out without a word. The one error names
  every such letter and the texts. In the API `requireCharacters` makes the same check.
- **No command writes over a file it reads**, also not when `--out` is a link to that file or another name of it. It is an error, and
  nothing is written.
- `toKeypoints` refuses a format it does not know. It gave the MediaPipe points under the wrong name.
- A claim `faces` or `twist` about a figure whose shoulders or hips show no direction is false. Before, `faces: up` and
  `faces: down` could both hold. In the finding `measured` is `null` then.

### New

- **A claim can say which way a part goes**: `forward`, `backward`, `leftward` and `rightward` in `expect`, each from one landmark to
  another, seen from above and counted from where the figure faces. A leg that should go out to the side and goes half forward is an
  error of `lint` now. The asanas on one leg say it of the lifted leg and of the foot they stand on.
- **Eight more asanas**: `hasta-uttanasana`, `ashva-sanchalanasana`, `urdhva-baddhanguliyasana`, `pranamasana`, `bhekasana`, `parsva-dhanurasana`,
  `maha-mudra` and `parvatasana`.
- **Seven asanas of the Ashtanga Intermediate series**: `salabhasana-a`, `salabhasana-b`, `laghu-vajrasana`, `kapotasana-b`,
  `supta-vajrasana`, `bharadvajasana-ii` and `eka-pada-sirsasana`.
- **Seven more of the same series**: `eka-pada-sirsasana-b`, `dwi-pada-sirsasana`, `dwi-pada-sirsasana-b`, `tittibhasana-b`,
  `tittibhasana-c`, `karandavasana` and `mayurasana`.
- **Six more of the same series**: `vatayanasana`, `parighasana-b`, `gomukhasana-a`, `mukta-hasta-sirsasana-b`,
  `mukta-hasta-sirsasana-c` and `baddha-hasta-sirsasana-b`.
- **Eight more asanas**, six of them headstands: `baddha-hasta-sirsasana-c`, `baddha-hasta-sirsasana-d`, `parsva-sirsasana`,
  `parivrttaikapada-sirsasana`, `eka-pada-salamba-sirsasana`, `parsvaika-pada-sirsasana`, `trikonasana-arm-over-ear` and `paschima-namaskarasana`.
- **Seven more asanas**: `eka-pada-sarvangasana`, `parsvaika-pada-sarvangasana`, `parsva-halasana`, `prasarita-padottanasana-ii`,
  `makarasana-in-salabhasana`, `simhasana` and `goraksasana`.
- **Six more asanas**: `salamba-sirsasana-iii`, `urdhva-padmasana-in-sirsasana`, `salamba-sarvangasana-ii`, `niralamba-sarvangasana-i`,
  `niralamba-sarvangasana-ii` and `eka-pada-setu-bandha-sarvangasana`.
- **Eight more asanas of Light on Yoga**: `malasana-ii`, `dwi-hasta-bhujasana`, `samakonasana`, `supta-trivikramasana`, `eka-pada-urdhva-dhanurasana`,
  `eka-pada-viparita-dandasana-i`, `sanmukhi-mudra` and `simhasana-ii`.
- **Six more asanas of Light on Yoga**: `parivrtta-paschimottanasana`, `akarna-dhanurasana`, `pindasana-in-sirsasana`, `parsva-sarvangasana`,
  `parsva-urdhva-padmasana-in-sarvangasana` and `uttana-padma-mayurasana`. The library has 217.
- **Four more series**: `ashtanga-standing`, `ashtanga-primary-seated` and `ashtanga-finishing`, the parts of the Ashtanga practice as sheets of their
  own, and `evening-rest`.
- **A muscle can have a side.** In `muscles` the name means both sides, as before, and `quadricepsL` or `quadricepsR` only the left or the right
  one, so the style Anatomy, the 3D view and the GLB colour the leg that works and not both. A list names a muscle once: `quadriceps` beside
  `quadricepsL`, or `quadricepsL` beside `quadricepsR`, is an error. `mirrorPose` swaps the sides, and `interpolatePose` keeps what both poses
  say of each side. `asanakit vocab` lists every entry with a name such as "Quadriceps, left". In the API these are `MUSCLE_ENTRIES`, the
  types `MuscleEntry`, `MuscleSide` and `MuscleOnSide`, and `muscleAndSide`, `muscleEntry`, `muscleName` and `namedSides`. The edit
  `set-muscle` takes an entry. In the Studio a teacher chooses Both sides, Left or Right beside the muscles.
- `isDocumentText(text)` in the API says whether a text is a document of asanakit, right or wrong and however it is written, or only has the word in it.
- **Every package has a README with an example that runs.** All commands and options are in the one of `@franzenzenhofer/asanakit`.
- **A guide that leads from an empty file to an asana that is right**, `docs/AUTHORING.md`: what to write, what lint says, what the picture
  shows, and the common mistakes with pictures. It has tables of bones, joint ranges, landmarks, cameras, props, annotations,
  `expect` relations, muscles and words that are written from the code. The API also gives `RELATION_IDS`, `RELATION_LIMITS`
  and `FAR_OUTSIDE_DEG`.
- **A sheet for a link or for a file.** `packSheet(sheet, 'pins', library)` names every library pose by its hash, and
  `packSheet(sheet, 'full', library)` carries every pose whole. Both have the same content hash, and both keep your `x-` keys.
- **A sheet keeps the drawings it was made with.** `asanakit sheet --spec` draws an older version of a bundled pose when the sheet pins
  it, and says which asanas have a newer drawing; before, that was an error. In the API `outdatedPins` lists them, `setPins` takes all or some of that list,
  and `missingVersions` says which old versions to bring, in the new field `versions` of the library given to `resolveSheet`.
  `findRevision(hash)` of `@franzenzenhofer/asanakit-library/node` is `getRevision` without the error.
- **Old drawings stay available.** From now on every version of a bundled pose can be fetched by its content hash, also after the pose was redrawn:
  `getRevision(hash)` of `@franzenzenhofer/asanakit-library/node` gives its text, and the Studio serves it below
  `https://asanakit.franzai.com/revisions/` from the next deploy. `revisionPath(hash)` of `@franzenzenhofer/asanakit-library/revisions`
  is the address. An unknown hash is an error. `canonicalPose` in `@franzenzenhofer/asanakit-engine` gives the text that a hash is made of.
- **A sheet can say how many pages it may fill**: `print: { columns: { pages: 2 } }`, or `asanakit sheet --spec --pages 2` for one print.
  asanakit finds the number of figures in a row that keeps them largest, and says so when the sheet needs more pages. A name that is too long
  for its line now breaks with a hyphen, and before "āsana" first.
- The JSON Schemas of pose, sheet, collection and backup files are served at
  `https://asanakit.franzai.com/schema/` (`pose-v4.json` and so on) from the next deploy, and each `$id` is that address. They also know the rules between
  two fields, such as `count` or `seconds`; the format lists what only asanakit finds.
- **A section without steps is printed** with its name and its rounds, and the Studio shows it.
- **A sheet is a real PDF.** `asanakit sheet --spec my.sheet.yaml -o sheet.pdf` writes all pages into one file, with lines that stay sharp and
  text that can be searched and copied, Sanskrit too. `render` and the contact sheet write `.pdf` as well. In the API `sheetToPdf` gives
  `{ pdf, problems }`: the bytes, the same in Node and in a browser, and what the sheet asks for and cannot have, such as fewer pages than it needs. It is in the
  new package `@franzenzenhofer/asanakit-pdf`.
- **A sheet file can be printed differently without a change to it**: `asanakit sheet --spec` takes `--style` and `--columns` beside `--paper`.
- **No option is passed over in silence.** An error now also says what an option without effect is for. New errors: an option given
  twice, a colour nobody knows, half a column or half a pixel, `--lib` beside a sheet file that carries all its poses, and a folder
  that has the name of an output file. When pages of an earlier, longer print lie beside the new ones, `sheet --spec` names them.
- Two pages of a print that would be one file, because one name is a link to the other, are an error, and nothing is written. So is a paint
  that is no colour, such as `url(#x)`, and in the API an unknown style, wherever it is given.
- **Six packages instead of one.** A web page can take `@franzenzenhofer/asanakit-engine` alone, without Node, native code
  or WebAssembly. The poses, the 3D outputs, the PDF and the physics are packages of their own. The command line still brings all.
- The format is written down in `docs/spec/format-v4.md`, complete enough for a second implementation.
- `docs/spec/PROMISE.md` says on one page what you can rely on for your files, and what to do when a new version of the format
  comes. From the release that brings a schema on, that schema never changes.
- An error in a file says what is wrong, on which line, and what was probably meant. With more than ten different misspelled words in one
  file, the first ten get a suggestion. A file with thousands of mistakes is refused in less than a second and no longer in half a minute.
- `validate` tells every problem of every file it was given, not only the first. `keypoints` and `landmarks` have `--settle`.
- `contentHash` says which exact content a pose or a sheet has, as `sha256:` and 64 digits: the same in Node, a browser and a
  Worker, whatever the order of the keys, the defaults written out or the spelling of a joint. A sheet has one hash whether it
  carries its poses or pins them. `samePose` compares the same content.
- `closestNames` gives the names a search may have meant when `searchPoses` finds nothing: "virbadrasna" is close to Vīrabhadrāsana.
- Findings of lint are data, with the measured angle and the limit, beside the sentence.
- The engine has its own vector maths and no longer installs `gl-matrix`, whose settings it changed for the whole program.
  `rotationTo` gives the shortest rotation from one direction to another, for packages that build on the solid body.
- `lint` reports a pose that does not say its side, and one that says a side although it has none. `mirrorPose` writes the
  other side as a normal document.
- **The other side of a pose is complete.** Floor contacts, claims, annotations and props are mirrored with the figure, in a
  step with a side, in `mirrorPose` and in the Studio. So `lint` no longer finds a mirrored foot in the air.
- **Both sides of an asana show the same.** The camera is mirrored with the figure, in a step with a side, in `mirrorPose` and in the
  Studio, so the two pictures are mirror images. Before, one of the two was seen from its far side. The `camera` of a step is mirrored
  too. A contact sheet of a sheet, `sheet --sheet <id>`, prints it after the name, as "Warrior I (R)". In the API `layoutGrid` also takes the steps of
  `expandSheet`, and `poseOfStep` gives the pose as a step with a side draws it.
- Editing a pose and a sheet is part of the engine, and so is the way from a point in the picture to a point in space.
- **A pose can say what must be true of it.** `expect` lists relations such as `touch: [ankleL, hipJointR]`, `straight: kneeR`,
  `twist: 30` or `faces: up`, and `lint` reports each one that is false, with what it measured and the limit.
- **Eight bundled poses are redrawn after their reference**: marichyasana-a and -c with bound hands, vrksasana with the foot
  against the standing leg, both standing hand-to-big-toe poses with the hand at the toe, setu-bandhasana on the crown with crossed
  arms, supta-baddha-konasana with the soles together, and savasana with the palms up. savasana, setu-bandhasana and
  marichyasana-a and -c also have a new default camera.
- **22 standing poses are redrawn after their reference**: the standing folds with the hands where they belong, the four
  prasarita-padottanasana with the pelvis the right way round, the triangles and side angles with the hand at the foot, the warriors
  with a front knee that bends the way its foot points, and feet and palms together where the asana says so.
  prasarita-padottanasana-c has a new default camera. samasthiti no longer says a side.
- **Six more bundled poses are redrawn after their reference**: malasana with the hips below the knees, the elbows inside them and the
  palms together, ustrasana with the hands on the heels, vajrasana sitting on the heels, garudasana with wound legs and arms,
  skandasana as a deep side lunge, and viparita-karani with the pelvis on a folded blanket and the
  legs at the wall.
- **Eight more bundled poses are redrawn after their reference**, the backbends and the core: Boat with the legs at 60 degrees, Low Boat with the
  hands behind the head, Upward Plank with the feet together and flat, Wild Thing, Sphinx, Cat, Cow and Tabletop.
- **Fifteen more bundled poses are redrawn after their reference**: headstand, handstand and forearm stand with a straight neck,
  shoulderstand, plough and ear pressure pose with an even back, supta-padangusthasana and supta-matsyendrasana on the back and no
  longer on the front, supta-virasana, apanasana, makarasana, and the arm balances vasisthasana, parsva-bakasana, tittibhasana and
  eka-pada-koundinyasana with the legs on the arms where they belong. parsva-bakasana, tittibhasana and
  makarasana also have a new default camera.
- **Two more bundled poses are redrawn after their reference**: astavakrasana with one arm between the thighs, the ankles crossed
  and both legs straight to the side, and kurmasana with the arms under the knees and no longer over them. Both have a new default camera.
- **The bundled poses have the names teachers use**: pyramid, reverse plank, plow, crane, butterfly, awkward, low plank, downdog,
  Naukasana, Bidalasana and many more find their asana. No two poses share a name: the common bridge is Bridge Pose, the one of
  the Ashtanga series is Setu Bandhasana. Renamed: Sage Koundinya's Pose II, Marichi's Pose A to D, Monkey Pose, Half Boat Pose,
  Easy Pose, Extended Hand-to-Big-Toe Pose.
- **Four bundled poses are written as variations** of another one: forearm plank, Reverse Warrior, Marichi's Pose C and the second stage of the
  Hand-to-Big-Toe Pose. Their figures and content hashes are the same. The Studio shows each beside its base. A pose file of yours that
  has one of the four as its base has to name the base of that one now.
- **Families and tags of the bundled poses are sorted anew**: all forward folds are in `forward-fold`, all planks in
  `arm-support`, 23 poses moved. Tags no longer repeat the family, the level or a sheet; the 13 words in use are in the authoring
  guide and in `RECOMMENDED_TAGS`. `searchPoses` reads the family of a pose too.
- The gaze of eight bundled poses follows the reference, and the muscle lists name a muscle as engaged and stretched only where the
  two sides differ.
- **Every asana can be known from its default picture**: 41 bundled poses have a better camera of their own. A figure drawn from
  the side is seen from its right and faces right, so the black limbs are the near ones; the seated folds are all seen from one
  place, a little before the figure and above it; Lotus, Bound Angle and Easy Seat show their legs from above. No figure changed.
  A sheet that gives a step a `camera` keeps it.
- **Every bundled pose shows its right side**: 26 poses that were drawn on the left, among them the triangles, the warriors and the
  lunges, are mirrored with their camera, words and cues, and 16 more were right and only said `left`. A sheet with `side: both`
  therefore prints the figure of the library as R and its mirror image as L.
- **The bundled poses say what makes them this asana**, from the reference of each: a Lotus has its feet on the thighs, a bind has
  its hands together. Every bundled figure keeps all of it. `lint` fails on a false claim, in the library as in a file of your own.
- **A pose has room for what a teacher adds**: `counterposes`, `cautions`, `modifications`, `references`, `review`, `updated` and
  `by`, all optional. `lint` reports a counterpose that is no pose of the library in use, and there `--lib` also counts
  beside pose files. `counterposeProblems` is the same check in the API.
- **A pose can be a variation of another one.** `extends` names the base, and the file gives only what differs; `null` takes a
  value away. Every command takes such a file, with the base from the library in use. The `hash` in `extends` says which
  exact base it was made for, and you are told when that one has changed. In the API: `parseAnyPose` reads it,
  `applyVariation` and `resolveVariation` make the whole pose, `readLibrary` reads files from anywhere. `parsePose` takes whole
  poses only.
- `extractVariation` is the way back: the smallest variation of a base that means a given pose. `diffPoses` lists what is
  different between two poses, as data: the fields, a turn of the whole figure, and each joint in degrees before and after.
  It compares positions as they are solved, so `joints` and `aim` for one position are no difference.
- **A copy says what it was made from.** `derivedFrom` in a pose, a sheet or a section of a sheet lists the originals with
  `id`, `name`, `hash` and `by`, the nearest first. In the API `fork(document, newId)` makes such a copy, and
  `forkVariation(variation, newId, base)` one of a variation. The list changes neither the picture nor the hash.
- **Several documents fit into one file**, `name.asanakit.yaml`, each after a line `---`: a collection with its poses and sheets, or a
  backup of everything, with the old version of a pose that a variation was made from. In the API `writeBundle` writes the text and `readBundle`
  reads it; a damaged document costs only itself. `asanakit validate` checks such a file and names the document and the line.
- `asanakit schema` also prints the schema of a `collection` and of a `backup`, and `serializeDocument` writes a document of any kind.
- **Sheets can be taken apart and put together.** `insertSections` copies sections or single steps of another sheet into yours, with
  the poses they need, and says in each section where it came from; with `'all'` it merges two sheets. `swapPose` shows another
  asana at the steps you name and keeps side, breaths and note. `diffSheets` lists what is different between two sheets.
- **Several steps of a sheet can be changed at once.** `moveSteps`, `duplicateSteps` and `removeSteps` take a list of places, and
  `placeGroupBeside` says where a group goes when it moves up or down by one.
- **A sheet can be built from pins and variations.** In the API `placePoseEntry` puts a pose into the list of a sheet as the sheet stores it: by its
  hash, as a variation or whole. `repeatSection` sets the rounds of a section.
- **The bundled practice sheets follow their reference.** The Ashtanga Primary sheet has every posture of the series that the library
  has, 11 more than before, in the order and with the breaths of the tradition. Sun Salutation B has all 17 counts, with a
  full vinyasa between the right and the left warrior, and both sun salutations say their rounds. The Hatha Beginner Flow has a new order, five
  rounds of cat and cow and a rest of five minutes, and takes the half hour it promises.
- The 3D viewer for web pages says where a point of the figure is seen, with `placeOf`, and which point lies under a place, with `pointAt`. `onDraw` tells of every
  new picture, so a page can lay its own marks over the figure.
- `searchPoses` finds poses by any usual spelling: `shavasana`, `vrikshasana`, `adhomukha`, `warrior 2`. The best find comes first,
  and a typing slip is forgiven when nothing else is found.
- `--gaze` and `--breath` (`gaze` and `breath` of `renderSvg`) draw where the eyes look, as a short dashed line from the head,
  and the breath, as a small sign in the corner. Off unless you ask.
- **Three new props: `bolster`, `chair` and `blanket`**, in pictures, in the 3D model and in the Studio. Without any value
  they have the measures of real ones.
- `borrowRegion` gives a pose the arms, the legs, the upper body or the head of another one. Lint finds nothing in the borrowed
  joints that it does not find in the asana they come from.
- `addProp` puts a block, a strap, a wall, a chair, a bolster or a blanket where a pose has a use for it, and `removeProp` takes it away. A hand on
  the floor is lifted onto its block.
- `dragLandmark` poses a figure by hand: pull a hand or a foot and the elbow or knee follows, pull the hips and the planted hands
  and feet stay, pull the head and the neck turns. Joint ranges and the floor stop a pull, and small moves never make a jump.
  A finger makes many calls: with the pose from which the pull began in `start`, hands and feet keep their places over all of them.
- `turnJoint` turns one joint by some degrees, whichever way the pose gives its bone, and `jointAngle` says where it is and how far it goes. What hangs on
  the joint goes along. A knee over a foot on the floor bends the other way round: the foot stays and the hips move.
- **Two fixes for what lint finds.** `reachContact` puts a hand or foot on the floor that should be there, the shortest way, and
  `limitJoint` brings a joint back into its range. Each gives the repaired pose, or says why there is none: a fix that would bring
  another finding is refused.
- `lint` finds the way to lie of some bent arms and legs for which it named a fault that is none.
- **`lint` measures from the skin of the body and not from the middle of a joint.** `contact` and the claims `onFloor` and `offFloor` ask how far the lowest
  surface of that part is above the floor on which the body lies. `contact` and `onFloor` allow 0.02 of the body height, about 3 cm, where they allowed 0.035 from the joint. `headCenter` is
  the skull, wherever it touches; `headTop` is the crown alone. A pose of yours that floated a little can get an error now.
- `lint` knows that a straight knee hardly turns: up to 23 degrees out and 10 in, growing to 45 and 30 when the knee is bent by 30 degrees.
  `rangeAt` gives the range of a joint for its bend, and `touchingOf` the parts of a figure that are on the floor for `lint`.
- A figure is not symmetric when only a palm, a foot or the head is turned: `lint` asks for `shows`, and accepts it.
- A gaze at the toes goes to the foot of the straight leg when the other one is folded, and no longer to the foot in half lotus.
- Pulling the fingertips of a nearly straight arm no longer bends the elbow by 15 degrees at the first touch when the hand is bent at the wrist, and `reachContact`
  puts such a hand on the floor with a straight elbow.
- Pulling a foot of a figure with `dragLandmark` cannot press its heel into the floor and lift the other foot off.
- `lint` no longer calls a hand bent far at the wrist, or a nearly straight elbow, beyond its range when the arm can be turned so that it is not.
  It works out how the bones of an arm or a leg can be turned, instead of trying it in steps, so a limb that a body can hold gets no finding, however little room it has.
  A wrist of upward-facing dog pulled with `dragLandmark` raised such a finding.
- **The way from one asana to the next.** `asanakit strip uttanasana ardha-uttanasana -o strip.png` draws it as frames in a row,
  five or as many as `--frames` says. In the API `interpolatePose(a, b, t)` gives the pose at any point of the way.

- The distance `contact` allows grows with the `scale` of the figure.
- The 3D viewer for web pages can stand on a page that scrolls: with `gestures: 'turn'` a finger that starts sideways turns the
  figure, and everything else is left to the page. `onLost` tells when the device takes the graphics memory away.
- Two figures can take turns in one picture without a jump from side to side: `middle` in the `stand` of `renderSvg` says what lies
  in the middle of the width.

### Better pictures

- **The hips are as wide as those of people**: 0.207 of the height across, the mean of men and women in ANSUR II, and no longer 0.254.
  The landmarks `hipJointL` and `hipJointR` are 0.123 apart instead of 0.17, so a figure of your own whose legs touch or whose hands hold a
  foot may need new angles; `lint` names what no longer fits. 110 bundled asanas are corrected, and who stands on one leg stands more upright.
- **Every bundled pose has been compared with a named reference** and says so in `review`, with the day, and with what is our inference. No yoga
  teacher has approved the figures. `docs/library/review-2026-12.md` has a picture of each family, what is confirmed and what is open.
- **24 more poses are redrawn, so that `lint` finds no error in the library:** among them the planks and Chaturanga, both Dogs, Bow, Cobra, Locust, Bridge
  and Wheel, the lunges, Half Moon, Warrior III, Splits and Crow. Palms and soles lie flat on the floor, and a backbend is shared by the whole spine.
- **79 poses are redrawn after an outside review, most of them so that they really lie on the floor:** shoulders and feet in Shoulder Stand and Plough, the head in
  Supta Kurmasana, Bhujapidasana, Marichi B and Yoga Mudra, the knees in Lotus. In Upward Lotus the palms are on the knees, in Setu Bandhasana the arms are crossed one over the other,
  in Garbha Pindasana they go through between thigh and calf, in Head-to-Knee B the heel is under the middle of the pelvis, and in Samasthiti the feet touch.
- **The Primary Series is complete at its end:** the ten breaths with the head lifted after the Half Headstand (`sirsasana-head-lifted`, new), the closing Seated Forward Fold with the
  wrist held, and a note for the rolls of Garbha Pindasana.
- **Five seated poses are the asana now, from every side:** Lotus has each foot on the opposite thigh, Bound Angle its soles
  together and its knees down, Head-to-Knee A its bent knee on the floor, the Wide-Angle Fold its legs wide, and in Child's Pose
  the hips rest on the heels. Lotus now has a side, `shows: right`, and the Wide-Angle Fold has none.
- **Ten more seated poses are redrawn after their reference:** Fire Log, Bharadvaja's Twist, Staff, Pigeon, Cow Face, Revolved
  Head-to-Knee, Seated Forward Fold, Easy Seat, the Three-Limbed Forward Fold and Hero. Hands that hold a foot or each other
  reach it, shins are stacked or crossed, and a folded leg bends the way its knee does. Cow Face has the right knee on top now and
  says `shows: right`; so does Easy Seat, with its right shin in front. The Three-Limbed Forward Fold and Revolved Head-to-Knee were
  drawn on the right side already and say so now.
- **Where one part of the body runs in front of another, the one behind stops shortly before it and goes on after it**, so
  twists and crossed legs can be read. It is a real gap on every ground, and a hand-drawn line keeps its swing. The style token
  `figure.occlusionGap` says how wide it is. Nothing is pale for being far away any more: both arms and both legs have the
  full tone of their side in every picture.
- A block, a chair or a blanket in front of the figure covers it, and does so in the drawn styles too.
- **A wall or a floor never covers the figure in 3D**, wherever it stands; one that goes through the figure is only its edges.
- The 3D viewer shows a figure of any `scale` whole. Before, a very large one did not fit and a very small one was a dot.
- A `plumb` line is as high as the picture. An `angle` whose ends are one landmark prints no label.
- `--background` also colours the inside of the head, and on a contact sheet the paper inside an outlined figure.
- A very long word no longer stalls a picture or a sheet. A chair of any size the format allows has a seat.
- **Eight more poses are the asana now, from every side:** Half Lord of the Fishes and Revolved Chair hook the elbow outside the
  opposite knee, King Pigeon rests on crown and forearms, Marichi B, Marichi D and the Half Bound Lotus Forward Fold have a foot in
  half lotus and the hands bound, Happy Baby holds the feet. Fish Pose (`matsyasana`) is the one of the Primary Series: legs in
  Lotus, hands on the feet, `shows: right`.
- **Five new poses, all of the Ashtanga Primary Series and on its sheet:** `utthita-hasta-padangusthasana-c`, the leg held up without the
  hand; `ardha-baddha-padmottanasana`, the standing fold with one foot bound in half lotus; `paschimottanasana-b`, the hands at the
  sides of the feet; `janu-sirsasana-b`, sitting on the heel; and `janu-sirsasana-c`, the foot on its toes. Four of them are
  written as variations.
- **The Primary Series is complete.** The last thirteen postures: Seated Forward Fold D (`paschimottanasana-d`), Wide-Angle Seated Forward
  Fold B (`upavistha-konasana-b`), Reclining Angle Pose (`supta-konasana`), Reclining Big Toe Pose B (`supta-padangusthasana-b`), Both Big Toes Pose
  (`ubhaya-padangusthasana`), Upward-Facing Seated Forward Fold (`urdhva-mukha-paschimottanasana`), Upward Lotus Pose (`urdhva-padmasana`), Embryo
  Pose (`pindasana`), Extended Legs Pose (`uttana-padasana`), Half Headstand (`ardha-sirsasana`), Bound Lotus Pose (`baddha-padmasana`), Yoga
  Seal (`yoga-mudra`) and Scale Pose (`utpluthih`). All are on the sheet but D of the seated fold, which is done in place of B. The library has
  153 poses.
- **Six more of the Primary Series, on its sheet too:** Arm Pressure Pose (`bhujapidasana`), Reclining Tortoise Pose (`supta-kurmasana`),
  Embryo in the Womb Pose (`garbha-pindasana`), Rooster Pose (`kukkutasana`), and the two folds of the Bound Angle Pose, `baddha-konasana-a`
  with the chin on the floor and `baddha-konasana-b` with the head on the toes. On the sheet the folds replace the upright seat.
- **New pose `matsyasana-straight-legs`**, the fish with straight legs that `matsyasana` was until now.
- **Five new poses that a general class needs:** Thread the Needle (`parsva-balasana`), Eye of the Needle, also called the supine figure
  four (`sucirandhrasana`), Revolved Abdomen Pose with straight legs (`jathara-parivartanasana`), Accomplished Pose (`siddhasana`) and
  Half Locust (`ardha-salabhasana`).
- **Five more for a general class:** Half Splits (`ardha-hanumanasana`), Upward Extended Foot Pose (`urdhva-prasarita-padasana`), Side-Reclining
  Leg Lift (`anantasana`), Bird of Paradise (`svarga-dvijasana`) and Pendant Pose (`lolasana`).
- **Four more:** Heron Pose (`krounchasana`), Sage Koundinya's Pose I (`eka-pada-koundinyasana-i`; II stays `eka-pada-koundinyasana`),
  Two-Legged Inverted Staff Pose (`dwi-pada-viparita-dandasana`) and Reclined Cow Face Pose (`supta-gomukhasana`).
- **Six more, the last of the common Hatha and Vinyasa postures:** Humble Warrior (`baddha-virabhadrasana`), Bound Side Angle
  (`baddha-utthita-parsvakonasana`), Seated Side Bend (`parsva-sukhasana`), Tripod Headstand (`salamba-sirsasana-ii`) and Half Locust B
  (`ardha-salabhasana-b`) are variations of their bases; Downward-Facing Hero Pose (`adho-mukha-virasana`) is whole.
- **No part of these asanas goes through another any more:** Crow (`bakasana`) has the knees on the back of the upper arms, in Marichi A the knee
  stands beside the ribs and in Marichi D in front of them, and the hands behind the back lie on it and not in it in Intense Side Stretch
  (`parsvottanasana`) and Reclining Tortoise (`supta-kurmasana`). In Upward Lotus, Embryo and Scale Pose the foot lies on the thigh, in Marichi C
  the knee stands before the ribs, and in Standing Split the face is in front of the shin. Hands lie on the back, the thighs or the waist in Marichi B, `samasthiti`, Eye of
  the Needle and Wide-Legged Forward Fold B, and in Head-to-Knee C the upright foot is clear of the belly.
- **No asana falls over any more:** in Tree Pose, Warrior III, Bird of Paradise, the three forms of Hand to Big Toe and Half Bound Lotus Standing Forward Bend the hip is over
  the standing foot. In Hand to Big Toe to the side the trunk stands upright over the foot and the lifted leg is higher. In Goddess Pose and Bound Side Angle
  the hips are between the feet and no longer behind them. A test measures the weight of every asana against what carries it.
- **The search puts the stage you typed first:** "Sage Koundinya I" gave II before I, because I is also the beginning of II.
- What lies equally far from the camera is always painted in the same order. A change nobody can see no longer decides
  which leg crosses over the other, and a filled trunk covers both arms alike.
- Hands, feet and heads are no longer blobs on printed sheets.
- A sheet has no blank page and no cell that runs over the edge, for every number of columns.
- Pictures are the same on every machine, whatever its language settings.
- No gaps at knees, elbows, wrists and ankles.
- The head is right from every camera, no line runs through it, and the neck ends at its outline.
- **In the styles `outline`, `solid` and `anatomy` the figure has a body.** A thigh is thicker than a forearm and every limb gets
  thinner toward its tip. The trunk follows the spine, with hips, waist, ribs, shoulders and neck, so a twist, a fold and a back
  bend show. A hand has a palm and a thumb, a foot a heel, a sole and toes. All of it is right from every camera. The style token
  `figure.body` is `line`, `outline` or `solid`; `figure.torsoWidth` and `figure.fill` are gone.
- **No arm and no leg is missing in `solid`.** What looks out behind another limb is drawn, where it used to be left out as too narrow. Grey and black parts
  lie against each other without a white gap, and the gap between two parts of one tone is finer.
- In `outline` and `anatomy` an arm beside the trunk is before or behind it as in `solid`. Locust B from the back has its arms outside the trunk now, and not
  across it.
- In `outline` and `anatomy` the line round a head that lies behind a shoulder ends at the shoulder. In Ustrasana and Marichyasana A it ended in the open.
- **Hips are round in `outline` and `anatomy`**, where a seat had two hard corners. In `solid` the arch between the thighs has no slits and no grey bar any more, and
  the shade on the back of the head is drawn as one piece or not at all, so no dark patch shows between two hands.
- In the Outline and Anatomy styles no line ends as a hook or lies loose in the middle of the trunk, and the line of the far leg or arm no longer stops halfway beside the near one.
- In the Outline and Anatomy styles lines that lie side by side no longer run together into a black blot. The line farther away ends where it meets the nearer one. The line round the head is as wide as that of the body, and a head that is tilted back keeps its chin.
- In Solid the ball of a shoulder or a hip has the tone of the trunk in every view, and the grey of a left arm or leg grows out of that ball. Before, a grey disc lay on the trunk in one view and a black cap on the limb in the next. The trunk goes on under that ball, so a shoulder behind a head or a leg hangs on its trunk, and no pale line runs round it in a small picture.
- In Solid an arm or a leg that points at the camera has one whole gap round what grows out of it, and two gaps no longer run side by side round a knee behind an arm. Backs, heads and joints are smooth curves at the size of a printed page: an SVG of Solid is about 13 KB larger for it.
- The hand that draws the line figures bends its way in slow bows, where it had small kinks, and the ring of a head has no corner where it begins. Every corner of a mat, a wall and a block is a corner: each side is a stroke of its own.
- The line of the floor goes on past the whole figure on both sides, also where the mat is narrower than the arms or the legs reach.
- Where two limbs cross in a line figure, no short crumb is left between two gaps, and a bone is in three pieces at most. The ring of a head makes way for one limb that runs over it, also off its middle, and stays whole under two.
- A shoulder or a hip that points at the camera is no knob beside the spine any more in a line figure without dots: the arm or the leg begins at the spine.
  A straight arm or leg stays straight, and hands, feet and bent knees stay where they are. `drawnLandmarks` has the places where the lines meet, for dots and words; `projectLandmarks` has the joints themselves, to pull at.
- In the line figures a foot seen from the front is a short stroke down and outward, where it was hidden behind the leg.
- **Muscles are patches on the body, where they belong**, from every camera and in every turned or twisted figure. They run from
  where they begin to where they end, and bend with the body over a joint. You see the ones the pose names, on the side that faces
  the camera: a full patch works, a striped one is stretched, so a black and white print says it too.
- **Every muscle is measured against an open model of the human body** (BodyParts3D, CC BY 4.0). In `anatomy` and in 3D the quadriceps lies on the
  front and the outside of the thigh, the hamstrings meet it, and the adductors get narrow toward the knee.
- The calf is as wide as in people and reaches farther round the inside of the shin, and the muscle on the front of the shin is narrower.
- In `anatomy` and in 3D a muscle narrows toward its ends as in people: the quadriceps stays broad down to the knee, and the spinal erectors are widest at the small of the back.
- `anatomy` leaves out the sliver of a muscle of the front of a limb that comes round its edge when it is looked at from behind, and the other way round. In the API every muscle of `MUSCLES` has `rounds`.
- The deltoid is a cap on the shoulder, the biceps is narrower, the forearm flexors lie toward the little finger, and the rotator cuff fills the shoulder blade.
- The glutes run from the sacrum over the seat to the outside of the thigh as in people, and the hip flexors from beside the spine through the pelvis and over the groin.
- The abdominals reach down to the pubis, the obliques from the pelvis to the ribs, the chest muscle has its full width, and the serratus lies on the side of the ribs.
- The lats are wider, the spinal erectors run up to the neck, and the trapezius runs down to the last rib.
- In 3D the two sides of a muscle along the spine keep the gap they have in a picture, and a muscle of the trunk lies on the shoulders and the seat where they bulge, no longer partly inside the body.
- In `anatomy` a stretched muscle that turns away from the camera has fewer and thicker stripes where the usual ones would be hairlines and the thicker ones still show the muscle. Where no stripes can be read it is left out.
- **Where two muscles overlap, the one nearer to the skin lies on top**, in the picture and in 3D. In the API every muscle of `MUSCLES` has a `layer`.
- The Latin names of the rotator cuff and the spinal erectors are right, and `Shin` is called `Front of shin`.
- All text is set in Source Sans 3, which comes with the engine. A PNG uses no font of the machine. The engine package
  also holds the Medium weight, for the titles of the Studio.
- Names and teaching cues break into lines and stay inside the picture.
- All figures of a sheet, printed or contact sheet, have one scale and one line weight, and the figures of a row stand on
  one floor line. The title of a contact sheet stands at the top left, as on a printed sheet.
- A block is a solid box, in the picture and in the 3D model, where it was missing. It bears the hand on its upper face and never
  sinks into the floor. Before, its middle was at the hand.
- **Strap, wall and ground are things in the room**, right from every camera, and they are in the 3D model too. A wall is a line from
  the side and from above and an outline from the front. The ground is round and always wider than the figure.
- **The number of an `angle` annotation is the angle of the joint in space**, the same from every camera. It used to be the
  angle on the picture. Where a limb points at the camera, the number stands there without an arc.
- All titles of a sheet, printed or contact sheet, have one size, and the number of a step stands clear of its title. On paper a row is as
  high as its own figures need, so lying asanas leave no empty half cells: the Primary Series took 5 A4 pages instead of 6, before its five new poses
  filled a sixth.
- Whatever an annotation draws stays inside the picture, and inside its cell on a sheet. Long labels break into lines, and
  texts stand beside their mark, on the outer side of the figure.
- The head of an arrow has the `color` of its arrow. The SVG has no `<defs>` and no ids any more, so pictures on one page
  cannot get in each other's way.
- **The 3D figure is the figure of the picture**, in the viewer, the pages, the GLB file and the Studio: the same style, colours,
  thickness and head, no nose, and on the mat instead of sunk into it. `--style` works for `view`, `html`, `gltf` and a `.html` of
  `render` too; the styles with a body have hands and feet. In `anatomy` the muscles lie on the skin in 3D as in the picture, and no bone is
  coloured any more. In the API the 3D options `color` and `leftColor` are gone, `style` takes their place; `bonesShowing` is gone
  too, `muscleSheets` says where a muscle lies. In the pictures of the styles with
  a body a lying figure lies on its mat too, and a settled figure rests on its real body.
- In the keypoint export the left thumb and little finger are no longer swapped, and the heel is under the ankle. The thumb
  stands beside the palm and the little finger at its edge, where the drawing has them.
- `strip` and `interpolatePose` turn the body the short way between two poses that lie or are upside down. Before, it could turn far
  around between two bodies that were nearly the same.
- When `limitJoint` repairs a joint on both sides, the `x-` keys of each side stay on their side.
- A head that is pulled down with `dragLandmark` stops where the skull meets the floor. Before, it sank into it and lifted shoulders, hands and
  knees off the mat.
- **Left and right are mirror images in every edit:** `dragLandmark`, `reachContact`, `limitJoint` and `turnJoint` give the mirrored
  pose for the mirrored asana, and `reachContact` looks for another place outward first. `interpolatePose` turns a figure that shows its left side
  to the back by the right.
- A command never writes over a file it reads, also when one of the two paths goes through a link, and a link to a file that is not there yet is
  followed to the right folder.
- `view --open` and `html --open` say so when the program that shows the page ends with an error within two seconds, and a page whose name begins with
  `-` opens.
- A PDF of a path that ends in the middle is an error, where the rest was left out without a word.
- `distinctPoses` keeps two poses apart whose ids and sides would make the same name.
- TypeScript finds the types of `three` for `@franzenzenhofer/asanakit-three`: they are installed with it.
- `insertSections` keeps the `x-` keys inside `extends` when the base of a copied variation gets a free id.

### Studio

[asanakit Studio](https://asanakit.franzai.com) is built anew, for a teacher with a phone in one hand. Whoever has used the app before gets it
by itself, at the second or third visit.

- **Two places.** The Library has every asana and every ready sheet. My work has what is yours: sheets, asanas and collections, each stored
  as you go, with Undo, earlier versions, and thirty days to bring back what you deleted.
- **"Make my own"** on any sheet or asana gives you a copy to change. It says where it came from, and the original stays as it is.
- **Build a sheet** by tapping asanas. Swap one, move it with a finger, set breaths, side and notes, take a section out of another sheet, and
  change an asana for this sheet only.
- **Change an asana** in three ways: take a variation, the arms of another asana or a prop; pull a hand, a foot or the hips in the drawing or in 3D;
  or set exact degrees. The Studio says when a body cannot do it, and offers the repair.
- **Print on A4 or Letter**, as many pages as you say, or save PDF, PNG, SVG and 3D files.
- **Share a link or a file.** The link holds the whole sheet, so a colleague sees the figures at once, without an account, and can make it their own.
- **Your work stays on your device**, and nobody else gets it. After the first visit everything works without a connection. "Back up now" puts all of it
  into one file.
- The search finds Sanskrit names in every usual spelling, also after a typing slip ("vrakshasana" finds Tree Pose), and "warrior two" is Warrior II.
- An address of the site that holds nothing answers 404. There is a `sitemap.xml`, and a message with the link shows a picture.

## 0.6.0 (2026-07-13, never published to npm)

- **asanakit Studio**, the editor in the browser: browse the poses, change every joint by touch, see the figure in 3D, compose
  practice sheets and share them by link. It works offline.
- **Practice sheets** on A4 and Letter: `asanakit sheet --spec my.sheet.yaml --paper a4`.
- The library grows from 45 to 121 poses, with the new sequences Surya Namaskara A, Surya Namaskara B and Hatha Beginner.
- The figure is drawn with a pen: lines swell and taper like ink, and the same pose always gives the same line.
- The head shows where it looks, in 2D and in 3D, and the figures look where their drishti says.
- The trunk has two bones, `spine` and `thorax`, so a backbend can arch in the chest.
- `lint` checks the neck, and five poses with impossible necks are corrected.
- The mat lies where it is put (`at`) instead of following the body, and is about a centimetre thick.
- A bone given in both `joints` and `world`, and an azimuth on a bone that points straight up or down, are errors.
- `--joints` draws a dot at every joint.

## 0.5.0 - 2026-07-12

- The `side` camera is turned slightly, so that the far side of the body shows beside the near one. `left` and `right` stay
  exact profiles.
- The figure stands on the mat instead of sinking into it: `y` of a mat is its upper surface.

## 0.4.0 - 2026-07-12

- The mat and the surfboard are 3D models with their own measures, in the picture, the viewer and the GLB file.
- The left side of the body has a colour of its own, dark grey by default: `--left-color` and `--right-color`.
- Joints understand `extend`, `adduct`, `internalRotation` and `externalRotation`. Two words for the same movement in one
  joint are an error.

## 0.3.0 - 2026-07-12

- `asanakit html` writes one offline page with the 3D viewer and a gallery: a sequence, the whole library, or one pose from
  five sides.

## 0.2.0 - 2026-07-12

- **Every pose is a real 3D figure now.** A picture is a view of it from any camera: `--camera three-quarter`, or your own
  angles.
- **Format 2** replaces format 1: joints speak `flex`, `abduct` and `twist` in degrees.
- `asanakit view` writes an offline page with a figure to turn and zoom.
- `asanakit gltf` writes a GLB or glTF model.
- `--settle` lets the figure come to rest on the floor with a physics engine.

## 0.1.0 - 2026-07-12

- The first release: poses as YAML files, drawn as SVG and PNG by the command line, with seven styles, muscles and annotations.
- 45 poses: 37 of the Ashtanga Primary Series, with the series itself as a sequence, and 8 surf postures.
- `lint` refuses bodies that cannot exist, and checks that the declared contacts touch the floor.
- Export of keypoints as MediaPipe-33 and COCO-17.
